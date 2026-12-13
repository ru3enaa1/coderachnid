# PostgreSQL pitfalls

From two projects' PostgreSQL 18 with a Node driver, an ORM and its migration tool,
2026-11 and 2026-12. Each one cost a red run or a silent hole first. Container traps
(Compose, PID 1, init) are in `../../blind-spots/references/docker-compose.md`.

## Server and storage

- **PostgreSQL 18's image keeps its data under `/var/lib/postgresql/18/docker`.** A volume
  mounted at the old `/var/lib/postgresql/data` leaves the real data in an anonymous
  volume that is lost when the container is recreated. Mount `/var/lib/postgresql`.
  Check: `docker image inspect <image> --format '{{json .Config.Volumes}}'`.
- **Roles belong to the server, not to the database.** Two migrations creating the same
  role at once fail with `unique_violation` (not `duplicate_object`), or with "tuple
  concurrently updated" if they alter it. Create roles behind a guard that catches both
  codes, and check their attributes instead of altering them. The race only happens where
  the roles don't exist yet, so exercise it on a fresh server in CI.
- **`SECURITY DEFINER` functions need `SET search_path = pg_catalog, pg_temp`.** An empty
  `search_path` is not enough: `pg_temp` is then searched first for tables and types, so a
  caller can shadow them. Check: a structure test that reads each function's settings.
- **An entrypoint script's `umask` is inherited by the image's own entrypoint.** A wrapper
  that set `umask 027` for its password files made the database's data folder unreadable
  for its own user ("Permission denied" creating it). Set the `umask` in a subshell.
  Check: `docker compose up --wait` on a brand-new project name and empty volumes.

## Triggers that forbid

- **A row-level trigger doesn't see `TRUNCATE`**, nor a statement that touches no row: a
  planted `TRUNCATE` emptied an append-only log protected by one. To forbid a statement,
  use a statement-level trigger.
- **A trigger created as usual doesn't fire under `session_replication_role = replica`**,
  which a superuser can set in their session; a `DELETE` in that mode wiped the log. A
  trigger that forbids is `ENABLE ALWAYS`, tested in replica mode.
- **Since PostgreSQL 15 an unprivileged role can switch to `replica`** if it was granted
  `SET ON PARAMETER session_replication_role`. That grant lives in `pg_parameter_acl`,
  which a check of the role's attributes doesn't read: check it too.
- **`TRUNCATE` of a table that foreign keys point at fails with 0A000 before any
  trigger runs.** A test that the trigger forbids it uses `TRUNCATE … CASCADE`, which
  reaches the trigger, or it proves the foreign key, not the trigger.

## Row-level security

- **`INSERT … RETURNING` also goes through the read policy**, and **`UPDATE … WHERE`
  needs to see the rows it filters**. A planted `true` in the insert or update policy
  stayed green because the read policy denied the same thing. Test the insert policy
  with an insert without `RETURNING`, and the update policy with an update that reads no
  column.
- **Permissive policies can hide a restrictive one**: when no permissive policy lets a
  row through, a broken restrictive policy is invisible. Test a restrictive policy alone,
  with a permissive `true` the test adds and removes.

## Values the database rejects that validation lets through

- **A text with U+0000 fails with SQLSTATE 22021**, a 500 from an input that passed
  validation: `\s` doesn't match NUL and `trim()` doesn't remove it. A lone UTF-16
  surrogate, in contrast, is stored as U+FFFD without a word. Reject NUL in every text
  that reaches the database, at the validation layer. Check: a test per text field with a
  NUL inside.
- **Year 0000 passes a `\d{4}` date pattern; the `date` type has no year zero**
  (SQLSTATE 22008). Reject it in validation. Check: a test with `0000-01-01`.

## Ordering and comparing

- **`jsonb` doesn't keep the order of keys** (it sorts them its own way, shorter first).
  Whatever is compared byte for byte is serialized with sorted keys, not read back from
  `jsonb` as written. Check: a golden test that round-trips through the table.
- **The server's collation may sort `r` before `S`.** `ORDER BY … COLLATE "C"` on an
  integer fails ("collations are not supported by type integer"). Sort in the test by
  code point, or order by a column of the right type.
- **`SELECT id::text AS id … ORDER BY id` sorts as text** (`'15'` before `'9'`): `ORDER BY`
  looks among the output columns first. Qualify the column (`ORDER BY t.id`).

## Checks, conflicts and time

- **A `CHECK` is evaluated on the proposed row of `INSERT … ON CONFLICT DO UPDATE`,
  before the conflict**: a second login failure returned 500 because the proposed values
  broke a `CHECK` that the updated row would have met. The `VALUES` must satisfy every
  `CHECK` on their own.
- **`ON CONFLICT (col) DO NOTHING` still raises 23505 from another unique index**: only
  the indexes it names arbitrate, and an unnamed one waits for the other transaction and
  then throws. Two simultaneous requests gave 201 and 500, three times in three. Name
  every unique index that can collide, or use `ON CONFLICT DO NOTHING` with no columns.
- **`timestamptz + interval '7 days'` depends on the session's time zone**: across a
  daylight-saving change it adds 167 or 169 hours. A `CHECK` that must match what the
  application adds in milliseconds uses hours (`'168 hours'`). Test with the session in a
  zone that has DST.
- **A job that didn't take its lock is not a job that found nothing.** With the lock held
  elsewhere, a run returned all zeros and the alarm said "up to date" while a delivery was
  two hours late. Report "skipped, no lock" as its own result, and test with the lock held
  from another session.
- **A race test that depends on timing passes with the code broken**: ten migrations at
  once, without the lock, came out green. Force the crossing: another connection holds
  `LOCK … ACCESS EXCLUSIVE` until every contender waits, then releases it.
- **Inside a transaction `pg_stat_activity` is a frozen snapshot**: a test waiting for ten
  sessions to block never saw one arrive. Call `pg_stat_clear_snapshot()` before each read.
- **`pg_stat_activity` lists more than sessions**: parallel workers carry the client's
  role, and autovacuum appears too. Count sessions with `backend_type = 'client backend'`.

## Driver and pool (node-postgres)

- **The driver parses `timestamptz` only in ISO `DateStyle`**: with the session in
  `SQL, DMY`, dates arrived as `Invalid Date` and every list returned 500. A `DateStyle`
  saved on the database would break every read: open each connection with
  `DateStyle=ISO, YMD`, and test with the opposite setting.
- **A mutant that swaps a parameterized query for another fails by protocol** (08P01),
  because the driver still sends the original's parameters: it proves nothing about the
  database. Plant mutants that take the same parameters, or none.

- **`pool.end()` resolves before the sockets close.** A `DROP DATABASE … WITH (FORCE)`
  right after it killed a backend that was still closing, and a run with every test green
  exited 1 on an unhandled `57P01` (2 runs in 10). Wait for each client's `remove` event
  before dropping. That error prints the whole connection string, password included: mask
  it in CI logs. Check: 20 runs in a row with no "Unhandled Errors".
- **A client emits `'error'` when the server ends its session**, besides rejecting the
  pending query. Without a listener the process dies with a stack trace ("Connection
  terminated unexpectedly"). Every client a command creates gets an `error` listener, from
  one helper. Check: a test where the server terminates a connected command.

## ORM and migration tool

- **An ORM may wrap every database error.** One wrapper's message carried the SQL and its
  parameters (the values), and the driver's error, with the SQLSTATE, sat in `cause`; a log
  line read `sqlstate: null` and `instanceof` the driver's error was false. Read codes from
  `cause`; never log or return the wrapper's message. A test that throws a bare driver
  error doesn't see this: make the ORM throw on a real statement.
- **A migration tool may hide the SQL error.** It exited 1 printing only "applying
  migrations…"; the server log had the error. Read the server log when a migration fails
  (`docker compose logs db --since 5m`), and show it in CI.
- **A migration tool may skip a file without a word.** A `.sql` missing from its journal,
  or with a timestamp not later than the last applied one, was never applied and the run
  "succeeded". Check: a test that every migration file is in the journal, in order.
- **A migration edited or deleted after it was applied goes unnoticed**: the tool records
  a hash and never compares it again. Compare the files with the applied hashes before
  every migration, and fail on any difference.
- **A schema generator that finds no schema writes nothing and exits 0** (a Windows path
  with `\` in its schema glob; an absolute output path joined to the working directory).
  A check of the generator demands its "no schema changes" message, not just exit 0.
- **Never let a schema-sync command (`push`) touch a database whose grants, policies or
  triggers the tool doesn't model**: it drops them. Changes go through generated
  migrations; don't even keep a script for `push`.
- **Rules over migration files read the comments too.** Keep forbidden words (drops,
  `LOGIN`, `PASSWORD`) out of comments as well, or the rule fails on prose.

## Backups

- **`pg_dump` 18 output changes on every run:** a random `\restrict` key and the dumping
  user as owner. For a comparable dump use `--restrict-key=<fixed>` and `--no-owner`.
- **In custom format, `pg_dump` ignores `--no-owner`**: owners are decided at
  `pg_restore` (`--no-acl` does strip grants). A mutant that adds `--no-owner` to the dump
  survives; put it on the restore.
- **A binary dump must not pass through a PowerShell 5.1 `>`**: it is re-encoded as text
  (41,435 bytes arrived as 42,466). Copy it out with `docker compose cp` and compare the
  SHA-256 inside and outside the container.
- **A mutant that breaks cleanup leaves temp files in the container.** After planting
  mutants, list the container's temp folder and remove what they left.
- **Some `CHECK`s don't survive a dump and restore as the same text**: `x BETWEEN a AND b
  AND …` and `(a, b) IN ((…), …)` are stored as nested `AND`/`OR` and come back flattened,
  so a schema comparison after restore failed on an empty database. Write them flat:
  `x >= a AND x <= b AND …` in one `AND`, the pairs in one `OR`. Test by backing up and
  restoring a fully migrated database and comparing schemas.
- **A throwaway database survives a test whose `afterAll` timed out.** After such a run,
  count them and drop the leftovers by exact name.
