# Test traps

Ways a test passes without proving anything, and the check for each. Each one cost real
time in a project before it became a rule.

## Tests that pass by luck

- **A negative case must be able to produce output if the filter breaks.** A mutation
  replaced "only confirmed items" with "all items" and nothing failed: the excluded test
  item had no data, so it produced nothing either way. Give it data that would trigger
  the rule if the filter let it through.
- **When the realistic fixture can't reach an edge** (ties, two candidates for one slot,
  a zero denominator, a dangling reference), hand-build one stored record with all the
  edges together and write one test per edge. Mutation survivors show which are missing.
- **Find items by identity, not by position.** When order comes from a computed score,
  "the first finding" changes as soon as the score does.
- **With the system clock, assert a date's shape; with a fixed clock, assert the date.**
  A test that pinned today's date failed the next morning.
- **Absence checks also scan embedded CSS and scripts.** "Doesn't contain `th:`" found
  `width:`. Match a precise pattern (` th:[a-z]+=`) or cut to the body first.
- **`rejects.toThrow()` passes on any error.** A test that "the private key can't be
  exported" passed because the call lost its `this`, not because the key was protected.
  Expect the specific error, and keep a positive control where the action succeeds.
- **Assert the call, not a side effect that comes later.** A test of "the server doesn't
  listen" read `listening` and passed with a `listen()` that was merely not awaited yet.
  Spy on the call itself.
- **A race test that relies on timing passes with the protection removed.** Force the
  interleaving: hold a lock from another connection until every contender waits, then
  release it.
- **Tests that read source as text don't build the app.** An unclosed `<div>` passed 549
  tests and the app didn't open (a parse error in the bundler). Add a test that compiles
  every source file, and still walk the real app in a browser before calling it done.
- **A manual walk against the development database leaves rows nothing can delete** (an
  append-only log keeps them). Walk against a throwaway database with its own server, as
  the tests do.

## Oracles: the obvious version checks the real one

When there are two ways to compute a result, one obvious and slow and one real, let the
first judge the second. The loop below is standard practice in competitive programming
and is **anticipated** here; comparing two builds of the same program is the form a real
project already confirmed (a trimmed runtime against the full one, byte for byte).

- **Write the brute-force version first** and check it against the examples worked by
  hand. If the oracle and the real version share a bug, they agree and prove nothing.
- **Generate many small random inputs.** Small ones reach the edges (empty, one, ties,
  duplicates) far more often than large ones, and a failure on five items can be read.
- **Seed the generator and print the seed** with every failure, so the case can be
  replayed. An unseeded generator finds a bug once and never again.
- **Stop at the first disagreement, shrink the input** until removing anything makes it
  pass, and keep that case as a named regression test.
- **Keep the comparison as a property test** (see the pyramid in `../SKILL.md`), with
  the oracle living in the test code, never in production.

## Mutation testing

- **Read each surviving mutant as a question:** is a test missing here? The first run's
  survivors pointed at real gaps (what enters a canonical input, comparison borders, a
  text looked up by position instead of type).
- **Keep a short list of known equivalent mutants** instead of chasing them. Example:
  removing `setRoundingMode(HALF_EVEN)` on a formatter whose default is already
  half-even changes nothing; keep the call, because it documents the rule.
- **Survivors on accessors nobody reads are a design smell, not a test gap.** Hold the
  finished value inside the draft instead of mirroring its fields.
- **Break the score down per class after each feature.** A 93% total for the project hid
  49% in a new reader. Hand-built edge cases raised the new code, on its own, above the
  bar.
- Mutation tools may run the tests in the build tool's runtime, not the toolchain's.
  Check which one when results differ from a normal run.
- **A plant that didn't apply looks exactly like a test that doesn't bite.** A `sed`
  pattern that matched nothing left the code intact and the run green. After planting,
  show the changed line, or count each plant's matches before running any test.
- **A plant must still be valid where it lands.** Swapping a parameterized query for
  `select 1/0` failed on the driver's protocol (the old parameters were still sent), not on
  the database, so it proved nothing. Plant a defect of the same shape.
- **A plant script runs once with no plant first and demands a pass.** When the
  environment is broken (the test runner can't start), every plant "is caught".

## Formats and determinism

- **Keep a format's writer and reader in one module**, with a round-trip test over real
  output and hundreds of randomized strings (quotes, backslashes, control characters,
  accents). A reader in another module, with another library, drifts.
- **Strict readers need fixtures in the real written shape.** Hand-written fixtures with
  missing fields stop loading once the reader is strict. That is correct: fix the fixture.
- **A determinism property must also permute the input order** (stored rows reversed and
  renumbered) and compare everything except storage ids. Repeating the same list proves
  nothing about tie-breaks.

## Checks over generated text

- **Run banned-phrase checks over generated output, not only templates.** A sentence
  built in code produced "100%", which sounds like a guarantee; the template tests never
  saw it. Walk the output model reflectively (every record and list) so a new field is
  covered without touching the test.
- **One banned-phrase list for the whole repository**, read by every module's tests and
  by the guard, so a phrase added once is enforced everywhere.
- **Text taken from data carries its own capital letter and final period.** Embedded in
  the middle of a sentence it gave "a The same role…" and "next..". Place it after a colon,
  strip its final period, and test the output for `..`. A name can also end in a period
  ("Corp."), so the helper that closes a sentence must not add a second one.
- **Run text checks over every sample case and the real data**, not only the unit
  fixture. The double period came from the third sample case, the only one whose company
  name ended in a period.
- **An explanation built in code states the real effect of each cause.** "Why the cap"
  also appeared for a cause that only delays. Each line takes its label from the effect
  stored in the data, and a test asserts the label per cause.
- **Tie text that quotes a fact to the source of that fact.** A screen named a backup file
  after the schema version and went stale with the next migration. A test now compares
  the text with the highest migration in the build.
- **A test of a forbidden text never writes that text whole**: the rule found its own
  test. Assemble the planted text from parts.
- **A source-scanning rule also matches look-alikes.** A ban on reading the clock with
  `now()` caught `performance.now()`, and, case-insensitive, read a schema's `z.date()` as
  `Date()`. Anchor the pattern to what it means, list the allowed spellings, and let a
  test of a wait rely on the runner's own timeout instead of measuring time.
- **A sentence that ends in an abbreviation keeps one period**: "at 3:57 p. m.." and
  "… Inc.." came from text assembled from parts. End such sentences elsewhere, and compare
  the whole generated sentence in a test.

## Checks over screens

- **A new automated check passes in a vacuum until its positive control.** A check for
  overlapping text said "all good" twice: it filtered on a width property its boxes never
  had. Prove each check by putting back the exact defect it targets: reverse-apply the
  fixing commit's change (`git diff <fix>~1 <fix> -- <file> | git apply -R`), see the
  check fail, then restore the file.
- **One defect, one check.** Overlapping text, a squashed scroll region, a primary action
  covered by another element, and a label clipped by its container's top edge are four
  different checks, and none of them sees the others. A panel that covers on purpose (a
  dismissible one) is not a collision: look for an element with a background on top.
- **A review script that falls back to an empty state reports green.** One resumed "the
  last record" only when a marker file existed; without it, it reviewed empty screens and
  said all good. Print the state reached first and read that line before the verdict.
- **Prepare state that lives only in server memory inside the same run** (an upload
  preview: upload the sample through the browser protocol). A one-use login link won't let
  a second script in.
- **A browser script's expected texts change with the screens' texts.** A journey test
  waiting for the old greeting failed after a copy change. Review those expectations with
  every change of screen text.
- **A tool that checks a placeholder view by its route stops checking it once that section
  is built.** When building a section, search the tools for its route and point them at a
  view that is still a placeholder.
- **A walk that only reads text misses what has no size**: a bar of width 0 passed every
  text check for weeks. Look at the screenshots, and measure what moves
  (`getAnimations()`, bounding boxes).
- **Changing only the `#` doesn't reload the page**, and a query string before the `#`
  does. A walk that tests opening a second link in the same tab went back to the first
  link's screen, or reloaded and tested nothing. Go through `about:blank` before each
  link, or put a marker on `window` and check it survives.
- **A simulated Enter (CDP `Input.dispatchKeyEvent`) doesn't submit without its text**:
  `keyDown` needs `text: '\r'`, or the good code looks broken.
- **A date input gives three Tab stops on one element** (day, month, year), and
  `document.activeElement` doesn't change between them. A keyboard walk counts repeated
  stops on the same element as one.

## Tools and fixtures

- **Review tools close what they open and fail loudly.** A browser-driven check that
  closes only on success leaves child processes that lock the profile and break the next
  run with an unrelated error. Close through the browser's own protocol in a `finally`,
  and fail with the likely cause instead of hanging (for example, a one-time key already
  spent).
- **Share test fixtures across modules as a test artifact** (a test-jar or its
  equivalent) instead of copying them, so presentation tests run on real core output.
- **Native dialogs go behind a port.** File pickers and the file explorer are reached
  through an interface with a primary test double, or a test pops a window on the
  developer's screen.
- **A guard piped into another command gates nothing.** `guard | tail -1 && git commit
  && git push` committed and pushed with the privacy guard failing: a pipeline's exit
  code is its last command's, and `tail` succeeded. Run a guard on its own before `&&`,
  or with `set -o pipefail`. Check: plant the forbidden term and see the chain stop.
  Confirmed 2026-11-28, on a release.
- **A wildcard pathspec in git crosses `/`, and a check that reads nothing passes.**
  `git grep … -- 'database/*.ts'` also read the test subfolder, and `'apps/*/src'`
  matched no file at all. Without `:(glob)` git matches the whole path with `fnmatch`.
  Write wildcard paths in checks as `':(glob)apps/*/src/**'`, and check the count:
  `git ls-files ':(glob)…' | wc -l` is not 0.
- **An option with an optional value swallows the next argument.** `vitest run --update
  x` ran every file: `x` became the option's value. Put the filter first and give the
  value explicitly (`--update=all`). Check: the run reports one test file.
- **A command-line flag may not reach every project of a workspace.** A hook timeout
  passed on the command line never reached the sub-projects, so the runs "measured" with
  it used the default. Before measuring with a flag, prove it takes effect: a case it
  should break must break.
- **The full suite with coverage is slower than any test alone.** Tests that start a
  process, seed a database or call Docker, and hooks that build a throwaway database,
  passed alone and timed out together; a timed-out hook skips its tests, and the next run
  is green. Give them named time budgets in the code (not a flag), and a test that fails
  when a hook or a process test lacks one. Check: ten full runs in a row exit 0. A test
  that counts the rows of every table grows with each new table: give it a budget from the
  start. When a gate times out only under load, run the same fail-fast chain with fewer
  workers (`--maxWorkers=4`, then 2, then 1); never raise the timeout, and never run the
  publish step on its own.
- **A check that walks git's file list misses a new file until `git add`**: the check
  exited 0, and the commit that added the file turned it red. And a file a broad
  `.gitignore` rule ignores (`*.md` outside some folders) never shows in `git status` at
  all: check with `git check-ignore -v <file>`. Before a commit with new files, add them,
  then run the checks.
- **The file-writing tool may turn `\uXXXX` escapes into the characters.** A U+2028 left
  literal inside a regular expression broke compilation; U+200B and U+00AD went invisible
  in code. After writing a file with escapes, sweep it with Node for
  `[\p{Cf}\p{Zl}\p{Zp}]`, and fix them with a script whose own text has no `\u`.
  **Backslashes are lost the same way**: `\\` in a shell heredoc arrived as `\`; `\b` in a
  Python script passed on the command line became a backspace (`\x08`); `\n` inside a JS
  string written from Python became a real line break; and in a JS template literal `\b`
  is a backspace, so a `new RegExp()` built from one needs `\\b`. Build a backslash with
  `String.fromCharCode(92)` or `chr(92)`, and sweep what was written for control
  characters too (`grep -c $'\x08'`, `cat -A`).
- **Scripted terminal input: an empty line is "Enter".** Use comments, never blank
  lines, as visual separators in an answers script.
