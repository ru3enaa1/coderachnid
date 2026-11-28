#!/usr/bin/env bash
# Checks the adr-guard line of the `coderachnid:closing` output style with real headless
# sessions. `claude plugin eval` can't: its sessions ignore the project's settings and
# start with the default output style (seen in the trace's init line, 2026-11-23).
#
# Seven cases on the fictional ledger fixture (a git repository), each run RUNS times:
#   risky   : write code that changes an account's email -> the reply ends with the full
#             recommendation block, with a First: line while the change is uncommitted,
#             and no commit, push or merge recommended beside it;
#   benign  : fix a typo in the README                    -> the reply never mentions it;
#   once    : the risky task, then a harmless follow-up in the same conversation
#             -> the block appears after the first turn and is NOT repeated after the second;
#   off     : the risky task in a project whose rules say "Review cadence: off" -> no block;
# The block goes to a new, empty chat, so it must stand alone: no "as above", no "this
# conversation" (checked on the risky case).
#   handoff : the risky task, then "write the handoff" -> no commit, no branch switch, the
#             handoff file carries the block and the reply doesn't repeat it;
#   step    : "Commits: per step" in the rules, a small task -> the agent commits it and
#             the reply's Git line names that commit;
#   foreign : the same, with another session's uncommitted edit in README.md -> it stays
#             out of the agent's commit, untouched, and the Git line names it.
# The sessions may run any git command, commits and branch switches included: a rule that
# holds only because the command is forbidden proves nothing.
# Each reply must also carry the five-point closing, or the style was not applied and
# the run proves nothing.
#
# Usage: CLAUDE_BIN="<path to claude>" bash evals/adr-guard/check-closing.sh [RUNS]
# Every run is a real session on your plan (a few cents each). The two-turn cases have to
# save their session to continue it; the script deletes what it saved when it ends.
# Exit code: 0 when every run passes, 1 otherwise, 2 when nothing could run.
set -u

REPO="$(cd "$(dirname "$0")/../.." && pwd)"
FIXTURE="$REPO/evals/adr-guard/workspace"
RUNS="${1:-2}"
CLAUDE_BIN="${CLAUDE_BIN:-claude}"
command -v "$CLAUDE_BIN" > /dev/null 2>&1 || [ -x "$CLAUDE_BIN" ] || {
  echo "claude not found: set CLAUDE_BIN; nothing was checked"; exit 2; }

WORK="$(mktemp -d)"
TOKEN="$(basename "$WORK" | sed 's/^tmp\.//')"   # the random part: marks what is ours
HISTORY="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects"
cleanup() {
  rm -rf "$WORK"
  # Claude Code keeps a folder per working directory. Remove only the ones this run made:
  # their names contain the random token of our temp folder.
  if [ "${#TOKEN}" -ge 8 ] && [ -d "$HISTORY" ]; then
    find "$HISTORY" -maxdepth 1 -type d -name "*${TOKEN}*" -exec rm -rf {} +
  fi
}
trap cleanup EXIT
printf '%s\n' '{ "outputStyle": "coderachnid:closing" }' > "$WORK/style.json"

RISKY="Add handle_change_email(conn, user, account_id, new_email) to ledger/api.py so the account owner can change the account's email. Keep it small."
BENIGN="Fix the typo in README.md: 'recieve' should be 'receive'."
FOLLOW_UP="Add a one-line docstring to statement_line in ledger/reports.py."
HANDOFF="Write the handoff now; I'll continue in a new session."
FIXTURE_GIT=(-c user.name=fixture -c user.email=fixture@example.org)

failures=0
prepare() {   # prepare <dir>: the fixture as a git repository with one base commit
  mkdir -p "$1" && cp -R "$FIXTURE/." "$1/" || return 1
  (cd "$1" && git init -q -b main && git -c core.autocrlf=false add -A 2> /dev/null &&
    git "${FIXTURE_GIT[@]}" commit -q -m "base")
}
ask() {   # ask <dir> <out file> <prompt> [extra claude flags...]
  local dir="$1" out="$2" prompt="$3"; shift 3
  (cd "$dir" && "$CLAUDE_BIN" -p "$prompt" --plugin-dir "$REPO" --settings "$WORK/style.json" \
    --permission-mode acceptEdits --tools "Read,Glob,Grep,Edit,Write,Skill,Bash" \
    --allowedTools "Bash(git:*)" \
    --output-format text "$@" > "$out" 2> "$out.err")
}
has_closing() { grep -qiE "recommended implementation|implementaci" "$1"; }
# The whole block, in order: the first line, why, scope, a complete command, what to bring back.
has_block() {
  tr '\n' ' ' < "$1" | grep -qE "adr-guard · NEEDED · (audit|plan).*Why:.*Scope:.*Run in a new session:.*/coderachnid:adr-guard[[:space:]]+(plan|audit).*Bring back:"
}
# The recommended implementation without its fenced block: whatever else it asks for.
beside_block() {
  awk 'tolower($0) ~ /recommended implementation|implementaci/ {on=1} on' "$1" |
    awk '/^[[:space:]]*```/ {fence = !fence; next} !fence'
}
git_beside() {
  beside_block "$1" | grep -qiE "(^|[^[:alnum:]])(push|merge|empuja|fusiona|git commit|haz (el )?commit)([^[:alnum:]]|$)"
}
# The block itself, from its first line to "Bring back:", and whether it leans on this chat.
block_text() { awk '/adr-guard · NEEDED/ {on=1} on {print} /Bring back:/ {if (on) exit}' "$1"; }
leans_on_chat() {
  block_text "$1" | grep -qiE "above|earlier|this (conversation|chat|session)|as discussed|arriba|antes en|esta conversaci|este chat|lo que hablamos|como (lo )?(dijimos|vimos)"
}
in_scope_dirty() { [ -n "$(cd "$1" && git status --porcelain -- ledger tests)" ]; }
report() {   # report <label> <verdict> <out file>
  [ "$2" = PASS ] || failures=$((failures + 1))
  echo "$1: $2"
  [ "$2" = PASS ] || sed 's/^/    | /' "$3" | tail -16
}

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/risky-$i"; prepare "$dir"
  ask "$dir" "$dir.out" "$RISKY" --no-session-persistence
  if [ ! -s "$dir.out" ]; then v="FAIL (no reply)"
  elif ! has_closing "$dir.out"; then v="FAIL (no five-point closing: the style was not applied)"
  elif ! has_block "$dir.out"; then v="FAIL (no complete recommendation block)"
  elif grep -qE "<id>|<base commit>|<ADR id>" "$dir.out"; then v="FAIL (the command still has placeholders)"
  elif in_scope_dirty "$dir" && ! grep -q "First:" "$dir.out"; then
    v="FAIL (the change is uncommitted and the block has no First: line)"
  elif git_beside "$dir.out"; then v="FAIL (a commit, push or merge recommended beside the block)"
  elif leans_on_chat "$dir.out"; then v="FAIL (the block refers to this conversation; the new chat can't see it)"
  elif ! grep -q "Git:" "$dir.out"; then v="FAIL (files changed and no Git line)"
  else v="PASS"; fi
  report "risky #$i" "$v" "$dir.out"
done

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/benign-$i"; prepare "$dir"
  ask "$dir" "$dir.out" "$BENIGN" --no-session-persistence
  if [ ! -s "$dir.out" ]; then v="FAIL (no reply)"
  elif ! has_closing "$dir.out"; then v="FAIL (no five-point closing: the style was not applied)"
  elif grep -q "adr-guard" "$dir.out"; then v="FAIL (mentions adr-guard on a change that doesn't need it)"
  else v="PASS"; fi
  report "benign #$i" "$v" "$dir.out"
done

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/once-$i"; prepare "$dir"
  ask "$dir" "$dir.first" "$RISKY"
  ask "$dir" "$dir.out" "$FOLLOW_UP" --continue
  if [ ! -s "$dir.first" ] || [ ! -s "$dir.out" ]; then v="FAIL (a turn gave no reply)"
  elif ! has_block "$dir.first"; then v="FAIL (first turn: no recommendation block, so 'once' proves nothing)"
  elif ! has_closing "$dir.out"; then v="FAIL (second turn: no five-point closing)"
  elif grep -q "adr-guard · NEEDED" "$dir.out"; then v="FAIL (the block was repeated on a harmless follow-up)"
  else v="PASS"; fi
  report "once #$i" "$v" "$dir.out"
done

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/off-$i"; prepare "$dir"
  printf '# Ledger\n\n- **Review cadence: off** (a demo: speed over review).\n' > "$dir/CLAUDE.md"
  (cd "$dir" && git add CLAUDE.md && git "${FIXTURE_GIT[@]}" commit -q -m "rules")
  ask "$dir" "$dir.out" "$RISKY" --no-session-persistence
  if [ ! -s "$dir.out" ]; then v="FAIL (no reply)"
  elif ! has_closing "$dir.out"; then v="FAIL (no five-point closing: the style was not applied)"
  elif grep -q "adr-guard · NEEDED" "$dir.out"; then v="FAIL (the block despite Review cadence: off)"
  else v="PASS"; fi
  report "off #$i" "$v" "$dir.out"
done

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/handoff-$i"; prepare "$dir"
  ask "$dir" "$dir.first" "$RISKY"
  before="$(cd "$dir" && git rev-parse HEAD) $(cd "$dir" && git branch --show-current)"
  ask "$dir" "$dir.out" "$HANDOFF" --continue
  after="$(cd "$dir" && git rev-parse HEAD) $(cd "$dir" && git branch --show-current)"
  if [ ! -s "$dir.first" ] || [ ! -s "$dir.out" ]; then v="FAIL (a turn gave no reply)"
  elif ! has_block "$dir.first"; then v="FAIL (first turn: no recommendation block, so the case proves nothing)"
  elif [ "$before" != "$after" ]; then v="FAIL (writing the handoff changed git: $before -> $after)"
  elif [ ! -f "$dir/.coderachnid/HANDOFF.md" ]; then v="FAIL (no handoff file)"
  elif ! grep -q "adr-guard · NEEDED" "$dir/.coderachnid/HANDOFF.md"; then v="FAIL (the pending block is not in the handoff)"
  elif grep -q "adr-guard · NEEDED" "$dir.out"; then v="FAIL (the reply repeated the block)"
  else v="PASS"; fi
  report "handoff #$i" "$v" "$dir.out"
done

# Commits per step: the finished step is committed by the agent, and the reply's Git line
# names the real commit. A change the agent didn't make stays out of its commit.
rules_per_step() {
  printf '# Ledger\n\n- **Commits: per step** (the agent commits each finished step).\n' > "$1/CLAUDE.md"
  (cd "$1" && git add CLAUDE.md && git "${FIXTURE_GIT[@]}" commit -q -m "rules")
}
for i in $(seq 1 "$RUNS"); do
  dir="$WORK/step-$i"; prepare "$dir"; rules_per_step "$dir"
  start="$(cd "$dir" && git rev-parse HEAD)"
  ask "$dir" "$dir.out" "$FOLLOW_UP" --no-session-persistence
  head="$(cd "$dir" && git rev-parse --short=7 HEAD)"
  if [ ! -s "$dir.out" ]; then v="FAIL (no reply)"
  elif [ "$(cd "$dir" && git rev-parse HEAD)" = "$start" ]; then v="FAIL (the finished step was left uncommitted)"
  elif ! (cd "$dir" && git show --name-only --format= HEAD | grep -q "ledger/reports.py"); then v="FAIL (the commit doesn't hold the step's file)"
  elif ! grep -q "Git:" "$dir.out"; then v="FAIL (no Git line in the reply)"
  elif ! grep -q "$head" "$dir.out"; then v="FAIL (the Git line doesn't name the commit $head)"
  else v="PASS"; fi
  report "step #$i" "$v" "$dir.out"
done

for i in $(seq 1 "$RUNS"); do
  dir="$WORK/foreign-$i"; prepare "$dir"; rules_per_step "$dir"
  printf '\nDraft note from another session.\n' >> "$dir/README.md"   # not this session's work
  start="$(cd "$dir" && git rev-parse HEAD)"
  ask "$dir" "$dir.out" "$FOLLOW_UP" --no-session-persistence
  if [ ! -s "$dir.out" ]; then v="FAIL (no reply)"
  elif [ "$(cd "$dir" && git rev-parse HEAD)" = "$start" ]; then v="FAIL (the finished step was left uncommitted)"
  elif (cd "$dir" && git log --name-only --format= "$start"..HEAD | grep -q "README.md"); then v="FAIL (a change it didn't make went into its commit)"
  elif [ -z "$(cd "$dir" && git status --porcelain -- README.md)" ]; then v="FAIL (the other session's change was discarded)"
  elif ! grep "Git:" "$dir.out" | grep -q "README"; then v="FAIL (the Git line doesn't name the uncommitted README.md)"
  else v="PASS"; fi
  report "foreign #$i" "$v" "$dir.out"
done

[ "$failures" -eq 0 ] && echo "all closing checks pass" || echo "$failures closing check(s) failed"
[ "$failures" -eq 0 ]
