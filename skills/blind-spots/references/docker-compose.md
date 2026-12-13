# Docker and Compose pitfalls

From projects that run their database, mail catcher and reverse proxy with Docker Compose
on Windows and in GitHub Actions, 2026-11 and 2026-12. PostgreSQL's own container
traps are in `../../safe-database/references/postgresql.md`.

## Interpolation and secrets

- **Compose interpolates the whole file for every command.** A `${VAR:?}` meant for one
  profile's service broke `docker compose up db` too, and CI without a `.env` failed until
  `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` were all set. A variable used by
  one profile goes as `${VAR:-}`, and the program that reads it refuses to start when it
  arrives empty (test that refusal).
- **`docker compose config` prints the values it reads from `env_file`s.** With
  `--profile '*'` it opened every profile's env file and wrote their secrets. Never paste
  its output into a report or an issue. `--no-interpolate` hides them in every version
  measured; `--no-env-resolution` alone did not in v2.40.3 (it did in v2.33 and v5.x).
- **Measure behavior that depends on the Compose version in the `docker:<n>-cli` image of
  each version** before a test demands it: CI failed on a version the local machine
  didn't have, and the CI log didn't name the version.
- **`--profile` is a flag of `docker compose`, not of the subcommand**:
  `docker compose --profile '*' config`, never `docker compose config --profile '*'`
  ("unknown flag").

## Processes and input

- **`docker compose exec` reads standard input even with `-T`**: inside a
  `while read … done < list` loop it swallowed the rest of the list, and the loop dropped
  one of four databases and ended without an error. Give it `</dev/null`, or loop with
  `for`.
- **On Windows, killing `docker compose exec` doesn't close its pipes**: the CLI starts the
  compose plugin as another process, which stays alive, and a test waited for the whole
  command after the kill. Reject on timeout without waiting for the pipes, and kill the
  tree (`taskkill /pid <pid> /T /F`).
- **A database that is PID 1 of its container restarts when an orphan exits with code 2.**
  A health check (`CMD-SHELL` with a variable, so `sh` stays as parent) cut by Docker's
  timeout left its child orphaned under `postgres`, which took it for its own crashed
  process: "the database system is in recovery mode" for every test, three times in two
  weeks. Run such services with `init: true` (PID 1 becomes `docker-init`), and test it on
  the running container. A container created before the change keeps no init until it is
  recreated.
- **An image without a `USER` runs as root** (a mail catcher did). Set `user:` to an
  unprivileged id, drop capabilities, a read-only root filesystem and a tmpfs for what it
  writes; check it still answers its health endpoint.

## When a check fails for no reason

- **Docker Desktop closed makes the whole suite fail without any code change**
  ("failed to connect to the docker API"). Run `docker info` before blaming the change.
- **A machine short of memory times out database hooks and restores**: two full runs
  failed at 30 s with every other test green, and the third passed. Before blaming the
  change, look at free memory and the container's log.
