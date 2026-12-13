# Windows shell pitfalls

## PowerShell 5.1

- `&&` and `||` do not exist. Use `A; if ($?) { B }`.
- Redirecting a native command's stderr (`2>&1`, `*>`) wraps each line in a
  `NativeCommandError` and sets `$?` to false **even when the build passed**. Trust
  `$LASTEXITCODE`, not the red text.
- `Set-Content` defaults to the ANSI code page. Pass `-Encoding utf8` explicitly.
- **A `.ps1` without a BOM is read as ANSI**, so accented literals in it don't match, and
  neither does a symbol such as `·`: a wait for a window title containing one ran to its
  timeout. Save scripts as UTF-8 with BOM, or match around the symbol (`-like "App*Home"`).
  A template with accents that such a script writes lives in its own file.
- **`Start-Process -ArgumentList @(...)` does not quote its arguments.** A folder under
  `C:\Users\First Last` arrived split in two, and the program exited complaining about an
  extra argument. Quote each path by hand (`` "`"$path`"" ``). Java's `ProcessBuilder`
  does quote.
- **Double quotes inside an argument to a native program get eaten.** A commit message
  with quotes reached `git` split: the pieces were read as paths (`pathspec '...' did not
  match`), the commit didn't happen, and what was staged went into the next commit. A
  `docker inspect` template with `"..."` failed with *bad character '='*. Write commit
  messages to a file (`git commit -F <file>`), and ask tools for JSON
  (`{{json ...}}` piped to `ConvertFrom-Json`) instead of quoting inside a template.
  Confirmed 2026-11-09. Write that file with the editor's file tool, not with
  `Set-Content -Encoding utf8`: PowerShell 5.1 then writes a BOM, and git keeps it at the
  start of the commit's subject. Confirmed 2026-12-04.
- **`Get-Content -Raw` followed by `Set-Content -Encoding utf8` damages every accent** of a
  UTF-8 file without a BOM, and adds a BOM. Change repository files with the editor's
  tool or a UTF-8 script, never with those two cmdlets. Confirmed 2026-12-07.
- **Cutting output with `Select-Object -First N` stops the producing process midway, and
  its `finally` doesn't run.** A script that plants a defect and removes it in `finally`
  left the defect in the source, and the next plants failed because of it. Send output to
  a file and read it afterwards; end with `git status`. Confirmed 2026-12-02.
- **Lines pasted into a PowerShell terminal all run, even after one fails**: with Docker
  Desktop closed, the stack, the database and the migration all failed and the error only
  showed at the end, as a connection refused. A guide the user pastes wraps its steps in
  `. { … }`, checks `$LASTEXITCODE` and `throw`s after each command. Confirmed 2026-12-10.
- **`Get-Content -Raw` reads a UTF-8 file without a BOM as ANSI.** A mutant planted by
  hand and restored with `[IO.File]::WriteAllText` left `Â«`, `â€¦` and `fallÃ³` in a
  source file, and its hash didn't come back. Read and write repository files with Node,
  or with `-Encoding UTF8`, and restore every edit by checking the hash (`git diff` of the
  file is empty). Confirmed 2026-11-26.
- **A native program's binary output through `>` is re-encoded as text**: it exits 0 and
  the file is bigger, with another SHA-256. Copy binaries with the tool's own copy command
  (`docker compose cp`) and compare hashes. Confirmed 2026-11-25.
- **A `.ps1` with `$ErrorActionPreference = "Stop"` dies when its output is redirected**:
  native tools that print warnings on stderr (Maven does) become terminating errors.
- PowerShell splits `-Dkey=path/file.txt` at the dot, and Maven then reads `.txt` as a
  build phase. Quote every `-D` argument that contains a dot.

## Processes

- `taskkill /IM java.exe` (or `node.exe`, `msedge.exe`) kills **every** instance,
  including other projects and the user's own browser. Find the PID by port
  (`Get-NetTCPConnection -LocalPort <port>`) or by command line, then stop that PID.
- **Stopping a background `npm run …` task leaves the `node` underneath alive**, still
  listening on its port (the shell dies, the grandchild doesn't). After stopping, look up
  who listens on the port and its command line (`Get-CimInstance Win32_Process`), and stop
  that process only if it belongs to this repository. A dev server with workers (a local
  edge runtime under its CLI) is stopped as a tree. Confirmed 2026-12-02.
- A headless browser driven over a debugging port leaves child processes alive if you
  kill only the parent, and they lock the profile folder. Close it with the protocol's
  close command, or by PID filtered on the profile path.
- **A child killed with `kill()` on Windows keeps `exitCode` null** and gets a
  `signalCode` instead; waiting for `exit` of a process that already exited never ends,
  and a test's `afterAll` hung and left its throwaway database behind. A process is alive
  only if both are null.
- **Two processes can't write the same log file.** A development server being stopped kept
  writing for a few seconds, and the new one failed to start, with no message. Give each
  start its own log file.

## Environment

- User environment variables set after a terminal opened are not visible in it. Read
  them with `[Environment]::GetEnvironmentVariable('NAME','User')`, or open a new shell.
- When two projects need different JDK, Node or Python versions, use a toolchain or a
  per-session script. Never repoint the global `JAVA_HOME` (or equivalent) that another
  project depends on.
- Home folders with spaces (`C:\Users\First Last`) break unquoted paths in JVM
  `argLine`s, Java agents and scripts.
- **Some settings split on spaces however they are quoted.** OpenSSH's
  `UserKnownHostsFile` takes several files separated by spaces, so a path under
  `C:\Users\First Last` became two paths, quotes or `~` notwithstanding, and the host key
  was never saved. Use the folder's 8.3 short name (`/c/Users/FIRSTL~1/...`, from
  `cmd /c for %I in ("<path>") do @echo %~sI`).
- **Docker Desktop may be installed per user** (`%LOCALAPPDATA%\Programs\DockerDesktop`,
  not `Program Files`). `failed to connect to the docker API at
  npipe:////./pipe/dockerDesktopLinuxEngine` means it isn't running. Check: `docker
  version --format '{{.Server.Version}}'` prints a version.
- **Docker Desktop updates itself when it starts and restarts its engine.** A `docker
  compose up` right after switching it on saw the database stop cleanly (SIGTERM, no
  out-of-memory, no restart counted) and lose its earlier events. Before blaming the
  container, read Docker's own log (`%LOCALAPPDATA%\Docker\log\host`).
- The Windows firewall drops packets silently. Connecting to a port that is not
  listening on the LAN address **times out** instead of being refused, so a test that
  proves "not reachable from the network" must accept both outcomes.

## Git Bash / MSYS

- Arguments containing `=/` get rewritten as Windows paths (`x=/` becomes
  `x=C:/Program Files/Git/`), and so does a leading `/`: `claude -p "/output-style"`
  arrived as `C:/Program Files/Git/output-style`. Prefix **that one command** with
  `MSYS_NO_PATHCONV=1`. Never export it for a whole script: it also stops the conversion
  other tools need, and `git -C "/c/Users/..."` then fails, so a reset step silently
  did nothing. Confirmed 2026-10-14.
- Heredocs and `sed` can eat backslashes: `\d` loses its slash and `\v` becomes a vertical
  tab. Write code, regexes and Windows paths with a file-editing tool. A heredoc turned
  `[\\/]` into `[\/]` in a YAML file, a class that never matches a Windows path, and
  inline code (`node -e`) lost the backslashes of a regex. Confirmed again 2026-10-13.
  Even a heredoc feeding an interpreter (`python - <<'EOF'`) lost them in an agent
  session: a `\\n` became a real line break inside generated code (2026-11-09).
- **Git for Windows ships GNU grep 3.0, which aborts (exit 134) on `-i` combined with
  more than one pattern** (`-f file` or several `-e`). Inside a loop, that abort looks
  like "no match", so a privacy or lint check passes without checking anything. Lowercase
  both sides and drop `-i`, treat any grep exit above 1 as an error, and run the check
  once against a planted term. Confirmed 2026-10-13.
- **The same grep strips the carriage return at the end of each line before matching**,
  so `grep $'\r'` never finds a CRLF file and a line-ending check reports "clean". Count
  CRs with `tr -cd '\r' < file | wc -c` (or use `grep -U`), and prove the check on a
  planted CRLF file. Confirmed 2026-10-13.
- **Windows paths stop at 260 characters by default.** A `git clone` into a deeply
  nested folder (a temp or scratch directory) fails with `Filename too long`, and a tool
  that falls back to SSH then reports a confusing access error. Test in a short path, or
  set `git config --global core.longpaths true`. Confirmed 2026-10-14 while testing a
  plugin install from GitHub.
- A Python heredoc in Git Bash may read the text as cp1252, so a replacement with accents
  finds nothing. Edit accented documents with a file tool. **Arguments with accents passed
  to Python on the command line don't arrive equal either** (two planted defects reported
  "not applied" with text identical to the file's), and a long heredoc with a script
  inside failed twice ("unexpected EOF"), while `cat > file` with no heredoc waits for
  input forever. Write the script to a UTF-8 file with the file tool and run it.
  Confirmed 2026-11-27 and 2026-12-01.
- **`bash` from cmd, PowerShell, `npm run` or Python's `subprocess` is WSL's**
  (`C:\Windows\System32\bash.exe`), even when Python runs inside Git Bash and
  `shutil.which("bash")` names Git's: Windows searches `System32` first. A script that
  needs Git Bash takes it from `git --exec-path` (`<Git>/bin/bash.exe`), and a test
  rejects one from `System32`. Confirmed 2026-11-26.
- **`<Git>/bin/bash.exe` is a launcher that puts `/mingw64/bin` and `/usr/bin` first.** A
  fake `curl` placed first on `PATH` lost to the real one, four tests passed with no call
  recorded, and the real `curl` probably reached a real monitoring service. Put the fake
  first inside bash (`bash -c 'PATH="<fake>:$PATH" …'`, with `cygpath -u`), and make the
  test fail if `command -v` doesn't return the fake. Confirmed 2026-12-10.
- Windows Python cannot see Git Bash's `/tmp`. Convert paths with `cygpath -w`.
- Tools installed for Windows (Node, Docker) may be missing from Git Bash's `PATH` in
  agent sessions. Prepend their install folder explicitly.
- **Even when Git Bash finds them, the Windows processes it starts may not.** `npm test`
  failed with `""node"" is not recognized`, and Node started from bash with `spawnSync
  docker ENOENT`: the `PATH` that cmd and node receive lacked both folders. Check: `cmd //c
  "echo %PATH%" | tr ';' '\n' | grep -i 'nodejs\|docker'`; where it lists nothing, run npm
  and the test runner from PowerShell. Seen in an agent's Bash, 2026-11-24. **The cause,
  found later: a `PATH` entry that isn't a folder.** Git Bash passes the Windows `PATH` to
  Windows programs only up to an entry such as `…\maven.zip\bin` (a machine variable
  pointing inside a `.zip`) and drops the rest. A Python started from Git Bash inherits it,
  and every planted defect "was caught" because `npm` never ran. Before npm in Git Bash:
  `export PATH="$(echo "$PATH" | tr ':' '\n' | grep -v '\.zip/bin$' | paste -sd: -)"`; the
  real fix (unzip, or repoint the variable) is the machine owner's. A script of planted
  defects runs once without a plant first and demands exit 0. Confirmed 2026-11-25.
- **Vitest and Vite fail when the drive letter is lowercase** (`c:\…`, as Git Bash and the
  VS Code extension open folders): see `node-typescript.md`, "Vitest".
- **`git worktree remove --force` follows a junction and deletes what is behind it.** A
  throwaway worktree whose `node_modules` was a junction to the clone's took the clone's
  `node_modules` and 57 tracked files with it (npm workspaces link packages back into the
  source folders). A worktree runs its own install and never gets a link into the clone.
  Check: the clone's `git status --short` is the same before and after removing it.
  Confirmed 2026-11-25, during an audit's probes; again 2026-11-27 in another project,
  where an untracked backups folder was lost for good. If a link is already there, remove
  it first (`cmd //c rmdir <link>`). **The opposite also happens:** a worktree's own deep
  `node_modules` fails to delete ("Filename too long"). Remove it with `Remove-Item
  -LiteralPath "\\?\<path>" -Recurse -Force` after checking it holds no links, then `git
  worktree prune`. Confirmed 2026-11-30.
- A tool shipped inside an editor extension lives in a versioned folder
  (`.../extension-2.1.296/...`) that disappears on the next auto-update. Find it with a
  glob each time, and make "tool not found" fail loudly: a check piped into `grep` that
  can't start prints nothing, which reads like a pass. Confirmed 2026-10-14.

## Line endings

- `core.autocrlf` / `text=auto` converts generated files to CRLF on checkout, which
  breaks byte-for-byte comparisons. Pin them (`*.svg text eol=lf`, golden files) in
  `.gitattributes` and verify on a fresh clone.
- **`grep -c $'\r'` counted every line as CRLF** in an agent's Bash, on files with no CR
  at all. Count carriage returns with `tr -cd '\r' < file | wc -c` (0 on LF).
- **With `core.autocrlf=true`, switching branches rewrites files as CRLF.** A test that
  read source as text and looked for `'\n}\n'` passed on one branch and failed on an
  identical tree after a checkout; a planted defect containing `\n` matched files the
  agent wrote (LF) and missed files git checked out (CRLF). Tests that read source
  normalize line endings first, run again after switching branches, and a plant script
  counts each plant's matches before running anything. Confirmed 2026-12-02 and 2026-12-04.
- **A folder-wide `text eol=lf` rule corrupts binaries placed there later** (a PDF golden
  in the goldens folder). Add a `binary` exception for them *after* the folder rule.

## Display

- At 125% scaling, a 1920×1080 screen gives a 1536×737 browser viewport. Also check
  1366×657.
