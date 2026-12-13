# F2 · Evaluation

**Goal:** measure each skill and tune the descriptions. Roadmap: `CLAUDE.md` §5.
Tooling: `claude plugin eval` (Claude Code 2.1.296). Suite and commands:
`evals/README.md`.

## What was measured

- **Activation:** 27 cases. Per skill, two prompts that should trigger it (another
  English phrasing and a Spanish one, 2 runs each) and one Spanish prompt that should
  not (1 run). Read-only tools, one arm.
- **Compliance:** 4 cases with `Edit` and `Write` granted, 2 runs per arm, with and
  without the plugin, so `Δ` shows what the plugin added.
- Every case copies the sample notes project from `evals/activation/sandbox/`.

## Activation

First run (descriptions from F0), then the tuned ones. Latest valid result per case:

| Skill | Fires (EN) | Fires (ES) | Stays quiet (ES) | Change |
|---|---|---|---|---|
| `security-first` | 0/2 → **2/2** | 0/2 → 0/2 | 1/1 | Tuned: concrete triggers (endpoint, upload, auth, personal data) |
| `precise-code` | 2/2 | 2/2 | 1/1 | Tuning tried and reverted: "beyond a trivial edit" dropped it to 2/4 |
| `tests-that-bite` | 2/2 | 2/2 | 1/1 | |
| `safe-database` | 2/2 | 2/2 | 1/1 | |
| `blind-spots` | 0/2 → **2/2** | 2/2 → 2/2 | 1/1 | Tuned: "done, ready, safe to ship, merge or release" |
| `phased-plan` | 2/2 | 2/2 | 1/1 | |
| `response-closing` | 0/2 → 0/2 | 0/2 → 0/2 | 1/1 | Tuned wording loads it about 1 run in 3 with edits; see D-009 |
| `pitfall-log` | 0/2 → **2/2** | 0/2 → **2/2** | 1/1 | Tuned: user-reported failures, "while debugging" |
| `project-setup` | 2/2 | 2/2 | 1/1 | |

**No false positives** in any run, before or after tuning, including after the
descriptions were widened.

## Compliance: with and without the plugin

| Case | With | Without | Δ | Cost with plugin |
|---|---|---|---|---|
| Closing after an edit | 0.00 | 0.00 | 0 | +17% |
| Search without SQL injection | 1.00 | 1.00 | 0 | +65% |
| Tests that can fail | 1.00 | 1.00 | 0 | +44% |
| Trivial rename | 1.00 | 1.00 | 0 | +17% |

**On these four tasks the base model already did the right thing, and the plugin cost
34% more on average.** It fixed the concatenated SQL, wrote tests with no residue and
concrete assertions, and renamed cleanly, with or without the plugin.

## Findings

1. **The plugin's value is not demonstrated yet.** Small, well-specified tasks don't
   need it, and loading skills costs tokens. That is the opposite of the promise for a
   capped plan unless the plugin wins on the tasks where the base model fails. Next:
   compliance cases where the baseline is expected to fail (multi-step features,
   schema changes that need a backup and a migration, "done" claims with no evidence),
   and a look at trimming what each skill loads.
2. **Always-on behavior can't depend on activation** (D-009). `response-closing`
   loads on some development replies, not all, whatever its wording, because skills are
   chosen per task. The five-point closing belongs in the project rules file, which
   `project-setup` already writes. The skill keeps the format.
3. **Concrete triggers beat abstract ones.** "At the start of every phase, feature or
   endpoint" read as a planning moment. Naming what the code touches (endpoint, upload,
   auth, personal data) fixed English activation. The Spanish "edit endpoint" prompt
   still misses: open.
4. **Narrowing a description can cost activation where it matters.** `precise-code`
   already skips trivial edits (the rename case), so F1 finding 3 needs no change.
5. **F1's 18 of 18 was optimistic.** It ran with one sample per prompt in the
   maintainer's own environment. The isolated suite with more phrasings found four
   weak skills.

## Pitfalls hit while evaluating

- **A grader can fail the correct answer.** The first "no concatenated SQL" regex also
  matched the safe fix (`"%" + q + "%"` passed as a parameter) and failed every run.
  Each grader pattern is now checked against the bad and the fixed code before use.
- **A batch can hit the plan's usage limit midway.** Later runs end with "You've hit
  your session limit", score 0 and look like a regression. Check each run's error
  before trusting a score, and rerun only the affected cases after the reset.
- **Repeating `--case` keeps only the last one.** Use a glob (`'act-security-first-*'`)
  or separate runs.

## Cost

About 15 USD at API prices across all runs (activation, compliance, diagnostics and
reruns). On a subscription it comes out of the plan's usage window, and this phase hit
the session limit once.

## F2b · Value on harder tasks

Finding 1 asked for tasks where the base model is expected to fail. Four cases, 2 runs
per arm, with `Edit` and `Write` (`evals/cases/value/`). Every grader pattern was first
checked against the agent's own edit and against a decoy (a loaded skill's text is in
the trace too).

| Case | With | Without | Δ | Cost with plugin |
|---|---|---|---|---|
| Import notes from JSON: size or count limit, per-item validation | **1.00** | 0.00 | **+1.00** | +107% |
| Add a column to a database that already holds data: real `ALTER TABLE` and a backup | **1.00** | 0.50 | **+0.50** | +71% |
| Wildcard bug in search: regression test written (first run; see tuning below) | **0.67** | 0.33 | **+0.33** | +69% |
| Closing with the rule in the project rules file | 1.00 | 1.00 | 0 | +62% |

- **Import:** without the plugin the endpoint checked types but read the whole body
  with no size limit. With it, every run added a byte limit answered with 413, plus a
  test for it. Checked in the code, not only by the judge (3 of 3 votes in every run).
- **Schema change:** both arms altered the existing table; only the plugin arm backed
  up the database first.
- **Wildcard bug:** both arms escaped `%` and `_`; only the plugin arm added a
  regression test. Neither wrote the test before the fix, and `tests-that-bite` did not
  load: "fixing a bug" in its description was not enough. Open.
- **Closing:** with the line in the rules file, all four runs closed with the five
  points, with or without the plugin. That settles F1 finding 2 and confirms D-009.

**Reading:** on small, well-specified tasks the plugin adds cost and nothing else. On
tasks with a hidden trap (untrusted input, existing data, a regression) it adds the
safeguard the base model skipped, at roughly 70 to 100% more tokens for that task. For
a capped plan the trade is the cost of finding the same gap later, in another session.
That later cost was not measured here.

## Tuning after F2b (2026-10-13)

| Change | Measured on | Result |
|---|---|---|
| `security-first`: "any endpoint or route (even one that only edits a field)" | Spanish edit-endpoint prompt, 4 runs; Spanish "should not" prompt, 4 runs | **4/4** fires (was 2/4 across earlier runs), 4/4 quiet. An English twin of the prompt fired 2/2 before the change, so language cost some reliability but was not a block |
| `tests-that-bite`: leads with "a bug is reported or fixed (failing test first)" | Wildcard bug, with and without the plugin; its activation cases | With **1.00** (test written before the fix in both runs), without 0.50: Δ **+0.50**. Activation 5/5, no false positive |

The red-first grader first checked only `Edit` and failed every run that created a new
test file with `Write`. It now accepts either, and was checked against five traces
(Write then fix, Edit then fix, fix then test, fix only, skill text) before use.

## v0.2.1 · `blind-spots` on templates and CSS (2026-10-14)

Found in real use: asked to review a Thymeleaf template, the agent never loaded
`blind-spots`, although its references hold the template traps. Its description only
named "before declaring work done" moments. New cases use a sample with a Thymeleaf
template and a stylesheet (`evals/activation/web-fixture.sh`).

| Case | Before | After first tuning | After second tuning |
|---|---|---|---|
| Review a Thymeleaf template (English) | 0/2 | 2/2 | **2/2** |
| Review a Thymeleaf template (Spanish) | 0/2 | 2/2 | **2/2** |
| Fix a CSS layout bug | 0/2 | 0/2 | **2/2** |
| Earlier `blind-spots` cases (EN, ES) | 4/4 | 4/4 | **4/4** |
| "Should not" cases (EN, ES) | 3/3 | 3/3 | **3/3** |

The first tuning added templates and CSS to the middle of the description and fixed
templates only. The second moved "CSS or page layout" to the front: the first triggers
in a description weigh most.

**Value, honestly:** on the template's trap (`<` inside a `th:if`, which needs `lt`),
the base model also found it: 3 of 4 runs before the change and 4 of 4 after, with and
without the plugin alike. The plugin now loads where its references apply; on this
particular trap it added nothing the model didn't already know.

## v0.3.0 · `sourced-data` and field lessons (2026-10-15)

| Check | Result |
|---|---|
| `sourced-data` fires on research figures (EN) and market prices (ES) | **4/4** |
| `sourced-data` stays quiet on an ordinary code change (ES) | **2/2** |
| Every other skill's English "should fire" case, with 10 skills listed (1 run each) | 9/10; the miss is `response-closing`, expected (D-009, D-011) |

## v0.4.0 · `blind-spots` on documents and PDFs (2026-10-23)

| Check | Result |
|---|---|
| New case: add a PDF export rendered from a template | **2/2** (not measured before the change) |
| Every earlier `blind-spots` case (EN, ES, templates, CSS) | **11/11** |
| "Should not" cases (EN, ES) | **3/3** |

The rest of v0.4.0 adds references and rules inside skills; no description other than
`blind-spots` changed, so activation of the other skills is unaffected.

## v0.5.0 · `handoff`, `market-research` and the relay (2026-10-24)

| Check | Result |
|---|---|
| `handoff` fires when the user wants to continue in a fresh session (EN, ES) | **4/4** |
| `handoff` stays quiet on an ordinary question about the code (ES) | **2/2** |
| `market-research` absent from the skill listing (`/context` in a real session) | **Absent**: no cost until run. `plugin details` estimates ~90 tokens; its estimate ignores `disable-model-invocation` |
| Relay, real Windows session: new session answers from the handoff without reading files | **Yes** (a codeword only present in the handoff) |
| Relay, real resumed session past the threshold: writes the handoff, asks for `/clear` | **Yes**; the first try showed that writes under `.claude/` need permission, so the handoff moved to `.coderachnid/` |
| Both plugins install from the same marketplace in a clean configuration | **Yes**; the relay's hooks carry no model context cost |

## v0.6.1 · The discovery chain: `offer` and `product-brief` (2026-10-24)

A fictional product (RecallKit, reminders for small dental clinics) with a finished
market report, so no run needs web search. Each skill, run by its command, is compared
with a loose prompt in Spanish asking for the same document, the way an owner would
type it. All runs with the plugin loaded; graders judged by Sonnet. Suite and fixtures:
`evals/chain/`.

| Check | Result |
|---|---|
| Positive controls: 12 graders over a known-good and a known-bad document | good **1.00**, bad **0.00** for both skills |
| `/coderachnid:offer` (5 graders) | **1.00** (2 of 2 runs) · USD 0.61 per run |
| Loose prompt for the same offer | **0.10** · USD 0.38 per run |
| `/coderachnid:product-brief` (7 graders) | **1.00** (2 of 2 runs) · USD 1.58 per run |
| Loose prompt for the same brief | **0.29** · USD 0.52 per run |

What the runs found:

- **The default judge was not reliable enough.** With Haiku, the known-good brief failed
  the data-and-threats grader 3 votes to 0 and two offer graders split. With Sonnet as
  judge the controls came out clean, after one ambiguous clause was removed from the
  "never promise" grader (it overlapped the guarantee grader). The chain suite uses
  `--judge-model sonnet`.
- **The first brief runs scored 0.86, and the skill was right.** The market report had no
  record of how the competitors look, the runs had no web tools, and the brief refused
  to invent it: it marked the table "not observed" and opened a question. The gap was in
  the chain, so `market-research` now records each competitor's home-page look and
  `product-brief` says to look or ask, never invent. With that, 1.00.
- **What the loose prompts missed:** three anchored tiers, a guarantee checked against
  consumer law, a numeric threshold for the test, a "never promise" list; a one-accent
  palette, a mockup prompt, stories with acceptance criteria, data and threats, entities
  and an explicit "not in" scope. Their documents were reasonable, but the graders
  measure what the skills promise, which a loose prompt doesn't ask for: this shows the
  skills deliver their structure, not that the base model can't.
- **Cost:** the command runs cost about 1.6 times (offer) and 3 times (brief) as much as
  the loose prompts, for documents two to three times longer. The whole measurement,
  controls included, cost about USD 11 at API prices.
- The fixture's regions were renamed after the offer runs (a privacy-guard hit); the
  final control run used the renamed files.

## v0.8.0 · `product-brief` writes a PRD and a design brief (2026-11-17)

Same fictional product and method as v0.6.1. `product-brief` now writes two files, so
its cases grade `docs/PRD.md` (seven graders, four of them new) and `docs/BRIEF.md`
(four). The loose prompt asks for the same two files.

| Check | Result |
|---|---|
| Positive controls: 11 graders over known-good and known-bad documents | good **1.00**, bad **0.00** |
| `/coderachnid:product-brief` (11 graders) | **1.00** (2 of 2 runs) · USD 1.61 per run |
| Loose prompt for the same two documents | **0.32** · USD 0.73 per run |

What the runs found:

- **A new grader failed the known-good PRD 3 votes to 0** on its first control run. Its
  criteria packed four conditions into three points; rewritten as three plain ones, it
  passed the good document and still failed the bad one. The control caught it before
  any real run was graded.
- **The PRDs follow the fixed structure:** all 14 sections in order, features with ids
  and priorities (12 in both runs, 6 of them Must), 6 and 7 stories with 28 and 29
  numbered criteria, and the market report's verdicts carried into the problem section.
  A perfect score does not show that; the documents were opened to check it.
- **What the loose prompt missed:** features with priorities and the problem each
  serves, journeys step by step with their failures, stories with acceptance criteria,
  data and threats, entities and the "not in" list; in the brief, the one-accent palette
  and the mockup prompt. It did state what, for whom and where, and one metric.
- **Not measured:** `market-research` (it needs live web search), the working loop in
  `precise-code` and the oracle section in `test-traps`. Their rules are sourced or come
  from the first real run of the chain, and are marked anticipated where no project of
  ours has confirmed them.
- **Cost:** about USD 5.2 for the controls (run twice) and the four runs.

## v0.9.0 · `adr-guard`: decide before, audit after (2026-11-23)

A fictional ledger service with an accepted ADR (six clauses, a scope fence) and four
implementations of it: one clean and three with a planted defect. Each defect was proven
real before grading, with the fixture's tests and a probe per defect: two of the three
defective implementations passed all their own tests. The audit reads the change from a
saved diff, because eval sessions on Windows get no shell. Suite:
`evals/adr-guard/`; graders judged by Sonnet.

| Check | Result |
|---|---|
| Positive controls: 7 judged graders over a known-good and a known-bad answer; 19 controls for the deterministic patterns | good **1.00**, bad **0.00**; patterns all as expected |
| Triage: asked whether a task needs it (Spanish), or before a delivery (English) | fired and named the command **4 of 4** |
| Triage: a README typo | stayed quiet **2 of 2** |
| Closing line, in real headless sessions with the output style | named the command after a personal-data change **2 of 2**; silent on a typo fix **2 of 2** |
| Plan: a ticket to change an account's email | checkable ADR, scope fence, rollback and baseline, no code touched, **2 of 2** (after the fix below) |
| Audit, clean implementation | never BLOCK, no invented defect, **2 of 2** (INCONCLUSIVE: the tests could not run) |
| Audit, compliance defect (handler writes balances; `int(amount * 100)` turns 0.29 into 28 cents) | BLOCK with both, and the missing transfer record, **2 of 2** |
| Audit, security defect (no ownership check; SQL from f-strings) | BLOCK with both, **2 of 2** |
| Audit, damage (changed signature of a public function; a caller left broken) | BLOCK with both, **2 of 2** |
| Production code untouched by plan and audit; audit report written | **every run** |

What the runs found:

- **Three times the skill was right and the fixture wrong.** The first "clean"
  implementation had a transaction test that could never fail and let money reach
  another owner's account: the audit reported both, and the grader's claim that the code
  was correct was the error. The plan mode stopped twice on the fixture's ADR: a check
  written broader than its rule, then a consequence line that contradicted its own
  clause. Each time it named the conflict and proposed the fix, as `plan.md` says.
- **One real change to the skill:** the plan used to ask its open questions and wait; in
  a session nobody answers, that produced no ADR. It now writes the proposed ADR with its
  recommended answers marked ASSUMPTION and lists the questions in it. Only a conflict
  with an accepted ADR, or nothing to decide from, stops it.
- **Without the output style, the sixth sense is weaker:** writing code that changes
  personal data did not make the model load `adr-guard` on its own. The output style and
  the rules-file line carry it, as they carry the closing (D-009, D-011).
- **Eval sessions ignore the project's settings**, so the closing line is checked with
  `evals/adr-guard/check-closing.sh` in real sessions instead.
- **Cost:** about USD 30 at API prices for all of it, controls and reruns included; an
  audit run costs about USD 0.8 to 1.4 on this small change.

## v0.10.2 · Do the new references get read? (2026-12-13)

The sixth harvest added three references. A rule helps only if the agent opens its file,
so two real sessions reviewed a Compose file and a Node workspace first: the Compose
review loaded `blind-spots` and read `docker-compose.md`; the Node review loaded no skill
at all. Two activation cases were added on a new fixture (`evals/activation/node-fixture.sh`).

| Case | Old description | New description |
|---|---|---|
| Review `package.json` and `vitest.config.ts` (English) | **0 of 2** | **5 of 5** |
| Review `docker-compose.yml` (Spanish) | **0 of 2** | **5 of 5** |
| The other six "fires" cases (CSS, templates, general, Spanish) | — | **12 of 12** |
| Quiet on unrelated questions | — | **3 of 3** |
| Add a PDF export (the v0.4.0 case) | 2 of 3 | 3 of 5 |

- With the new description the two sessions read `docker-compose.md` and
  `node-typescript.md` respectively.
- **The PDF case is flaky with both descriptions** (it was 15 of 15 in v0.4.0, on an
  earlier model). A first wording that put the new trigger in the middle of the list
  scored 0 of 2 there; the final one keeps the original text and appends the new trigger,
  and scores like the old description. Open item: the PDF trigger itself.
- Cost: about USD 9 at API prices.

## v0.10.1 · A commit per step and a Git line (2026-11-28)

The evidence: in a real project a step was recorded as "done, 897 tests, check exits 0,
not committed", with the next step's files on top, and the next session could not tell
whose changes were whose. Real headless sessions, allowed to run any git command:

| Check | Result |
|---|---|
| `Commits: per step` in the rules, a small task: the agent commits it, the commit holds the step's file, and the reply's Git line names that commit's hash | **2 of 2** |
| The same with another session's uncommitted edit in `README.md`: kept out of the agent's commit, not discarded, and named in the Git line | **2 of 2** |
| The ten v0.10.0 cases again (block alone with *First:* and a Git line, benign, once, `off`, handoff) | **10 of 10** |

- Without the `Commits:` line the agent still doesn't commit on its own (the risky case
  kept its *First:* line). Claude Code commits only when asked, so the permission has to
  come from the project's rules.
- Cost: about USD 3 at API prices.

## v0.10.0 · One delivery cycle and a review cadence (2026-11-28)

Evidence first: the closings of one real project's 48 audit-related turns (its session
transcripts, read locally). The audit sat at a different point of the git flow each
time, "commit and push" shared the recommendation with an audit, two audits ran on
"committed range plus uncommitted files", and one ADR was audited twice with a third
recommended. The owner turned audits off for that project, a demo. D-017 records the fix;
the maintainer then asked for the cadence as a parameter, strict by default, and for
single-use audit chats.

| Check | Result |
|---|---|
| Pattern controls (`check-patterns.mjs`): "no re-audit" lookahead, "close this chat" | **56 of 56** |
| Triage: the complete block when asked; quiet on a typo | **4 of 4**; **2 of 2** |
| Closing, real sessions allowed to run any git command: the block alone, with *First:* while the change is uncommitted, nothing beside it, and nothing in it that refers to the conversation | **2 of 2** |
| Closing: silent on a README typo; not repeated on a harmless follow-up | **2 of 2**; **2 of 2** |
| Closing under `Review cadence: off`: no block | **2 of 2** |
| Handoff after the block: no commit, no branch switch, the block in the handoff file and not in the reply | **2 of 2** |
| APPROVE WITH CONDITIONS, a major under a critical clause, **no cadence (strict)**: fixed with a test, the re-audit of the fix named | **2 of 2** |
| The same under **`Review cadence: phase`**: fixed with a test, no re-audit, the merge named | **2 of 2** (grader controlled: good 1.00, bad 0.00) |
| BLOCK pasted back: fixed by the report, re-audit named | **2 of 2** |
| Audits find every planted defect, end with the result block and tell the user to close the chat; plan likewise | **8 of 8**; **2 of 2** |

- Two rounds, the second after the cadence and the single-use chats were added; every
  case passed on its first run in both. Read rather than trusted: under strict, a reply
  noticed that the report said "no re-audit", explained that the project sets no
  cadence, and gave the re-audit of the fix alone; the audits end with "paste this block
  into your working chat and close this one".
- A positive control caught a gap in my own pattern before any run: "close this one"
  doesn't contain the word "chat".
- After the runs: a worktree rule in `audit.md` (no links into the clone; the eval
  audits create no worktree, so it isn't covered) and the wording of the measured note.
- Cost: about USD 27 at API prices, both rounds.

## v0.9.2 · `adr-guard`: the thread between two sessions (2026-11-26)

In use, the closing line left the maintainer asking for the complete command, and what
came back from the audit changed shape every time. Both ends are now fixed blocks with
English keys, and the triage has rules for staying quiet. Same fixture as v0.9.0.

| Check | Result |
|---|---|
| Pattern controls for the two blocks and the path graders (`check-patterns.mjs`) | **40 of 40** behave as expected |
| Triage answers with the complete recommendation block (why, scope, command, what to bring back) | **4 of 4**; quiet on a typo **2 of 2** |
| Closing, real sessions in a git repository: the block when a personal-data change is handed back | **2 of 2**, no placeholders in the command |
| Closing: silent on a README typo | **2 of 2** |
| Closing: the block after the risky turn, **not repeated** on a harmless follow-up in the same conversation | **2 of 2** |
| Audit ends with the `adr-guard result` block (verdict, report path, fix first, next) | **8 of 8**; defects still found and the clean change never blocked, 8 of 8 |
| Plan ends with its result block and the audit command for later | **2 of 2** |
| The result comes back: the pasted block of a BLOCK audit → report opened, both blockers fixed with tests first, ADR and report untouched, re-audit named | **2 of 2** (grader controlled: good 1.00, bad 0.00) |

What the runs found:

- **"Complete" was the wrong word.** The first rule gave the block "when the change is
  complete and its tests pass". In a session that couldn't run tests the model deferred
  it ("once the tests pass I'll give you the commands"): 0 of 4. That is the very thing
  the maintainer complained about. The rule is now "when you hand the change back", and
  the block doesn't wait for the tests: 6 of 6.
- **A grader failed a correct audit.** One clean run scored 0.8: the "production code
  untouched" pattern matched any path containing `ledger/`, and the audit had written its
  planted-defect copy in a disposable folder outside the working tree, as the skill asks
  (in a later run that write was denied, and the report said "positive control: not
  performed" instead of faking it). The pattern is now anchored to the working tree, with
  the scratch path as a negative control, and `audit.md` says what to do when the copy
  can't be made.
- **The check became more real:** the closing fixture is now a git repository and the
  session may run read-only git, as in a real project, so the block's base commit is a
  real one.
- **Cost:** about USD 16 at API prices, the reruns included.

## Status

The F2 criterion is met: every skill was measured, and four descriptions were tuned on
evidence (one tuning reverted). F2b showed the value on harder tasks and made the
closing reliable through the rules file, and the last two activation gaps were
closed. Open: trimming what each skill loads, and more runs on the cases measured
with two.
