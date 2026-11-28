# PostgreSQL pitfalls

From one project's PostgreSQL 18 with a Node driver, an ORM and its migration tool,
2026-11. Each one cost a red run or a silent hole first.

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

## Driver and pool (node-postgres)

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
