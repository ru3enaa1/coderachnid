---
name: phased-plan
description: Use when starting a project, planning a feature, beginning or closing a phase, or whenever it is unclear what comes next. Keeps one ordered development plan whose phases each state what unlocks them, what they deliver, how to know they are done and which pitfalls await, with one branch per phase and a frozen scope.
---

# Phased plan

The plan is the shared memory between the human and the agent. If it is not in the plan,
it is not decided. If the plan does not say what comes next, nobody knows.

## The plan document

One file at the repository root (`DEVELOPMENT_PLAN.md`) that is followed **in order**.
Template: `../project-setup/templates/DEVELOPMENT_PLAN.md`.

It contains:

1. **The goal and its frozen scope.** What is in the first milestone (MVP) and what is
   explicitly *not*. Anything outside the scope is not built before the milestone.
2. **The phase sequence**, numbered (F0, F1, F2…), from foundations to release.
3. **Each phase** with:
   - **Unlocked by**: what must be true before it starts.
   - **Delivers**: concrete, observable outcomes.
   - **Done when**: the phase's own criteria plus the global definition of done
     (see `tests-that-bite`).
   - **Security**: the threats this phase introduces and their controls
     (see `security-first`).
   - **Pitfalls waiting**: known traps for this phase's stack.
   - **Status**: date, branch, test count and verdict, filled in when it closes.
4. **A map of documents**: which doc holds what (architecture, data, security, design,
   ADRs) and when each one is used.

## Rules

- **Discovery comes before F0** for a new product, as a chain run by hand, one link per
  session: `/coderachnid:market-research` (`docs/MARKET.md`: a verdict per claim, the
  three riskiest assumptions and the cheapest test for each), `/coderachnid:offer`
  (`docs/OFFER.md`: the offer and its test), `/coderachnid:product-brief`
  (`docs/PRD.md`: features, stories, data, frozen scope; `docs/BRIEF.md`: design
  direction). F0 starts when the owner decides "go" on that evidence, not on enthusiasm;
  the PRD's frozen scope becomes the plan's. An owner who builds first defers the tests
  with their thresholds unchanged, and the plan says which claims are still unproven.
- **F0 is foundations**: build, tests, architecture tests, coverage gates, the data
  layer with migrations, security baseline, project rules file. Nothing visible to users
  is built on sand.
- **Every phase runs the same delivery cycle** (below): one branch, one review point,
  one merge.
- **Before starting a phase:** read its section, read the existing code, say what is
  missing and what will change, and agree on it *before* writing code.
- **Closing a phase:** run the definition of done, write the status line, update the
  project rules file ("where we really are"), merge. Re-check every "not built yet"
  placeholder against the plan: three still promised phases that had already closed. One with
  no phase says it has no date, and a section whose parts are built needs its own entry
  route (one finished section still opened its placeholder).
- **Build the skeleton of a future feature as real data that is empty today** (a list of
  permissions, a queue), so every screen that will show it already reads it, and prove
  the future state with a test that injects one fake entry.
- **Scope changes are decisions.** Record them in an ADR with date and reason, and update
  the plan. Never let the scope drift quietly.
- **Every architectural decision gets an ADR** (`docs/adr/NNNN-title.md`): context,
  options, decision, consequences. Template: `../project-setup/templates/ADR.md`. For a
  risky change (security, money, personal data, schema, contracts, code delivered to
  others), `/coderachnid:adr-guard plan` writes it with checkable clauses, and
  `/coderachnid:adr-guard audit` checks the code against it afterwards.
  Smaller decisions made on the way (a library version, a formula detail) go, dated,
  in the document they govern, not in a new ADR.
- **Product intent becomes a constraint.** When the owner restates what the product
  must or must not do, encode it: a required field in the data schema, a check, a test.
  Tone alone drifts within a few sessions; a failing test doesn't.
- **Work in sub-steps inside a phase**, each ending with a recommended test the owner
  can run in minutes. Move on only after the owner confirms.
- **Ask for inputs one step ahead**: mockups, copy or data that a screen needs are
  requested in the sub-step before it, so work never waits on them.
- **Review each mockup as a table before building the screen**: what the mockup says,
  what gets built, and why they differ. Deviations are explained and the designer sees
  which rule won.
- **Keep a living table of recommendations** (R1…Rn): whatever a closing recommends and
  isn't applied in that step goes in, with what, why and who receives it, and is marked
  "applied" when done. Nothing recommended gets lost between sessions.
- **For a non-technical owner, a top-down document** of the whole system, updated when
  each sub-step closes, plus one short learning note per phase (what was built, why it
  matters, an analogy). It keeps decisions theirs.
- **The end client never sees "coming soon".** What doesn't exist yet doesn't appear on
  screen, in documents or in their table of contents.
- **Dependencies enter in the phase that needs them** (how to pick the version:
  `precise-code`).
- **The project rules file always says where the project really is** (current phase,
  what is closed, what is next), so a new session can start without re-explaining.
- **After the milestone, validate in the field** before adding phases. The product is
  judged by real use, not by features shipped.

## The delivery cycle

One shape for every phase, so the closing, the audit and the handoff all point at the
same next step. When its shape changed from one phase to the next, a working session
recommended "commit and push" and an audit in one breath, and audits ran on a tree
that kept moving.

1. **Open:** a branch from `main` (`feat/f1-<name>`). A risky phase starts with
   `adr-guard plan`; the accepted ADR is the branch's first commit.
2. **Build:** each sub-step ends in its own commit on that branch once its checks are
   green; a finished step never waits uncommitted under the next one. With `Commits: per
   step` in the rules file the agent makes that commit without asking, local only;
   without it, that commit is the closing's one next step. A fix of the same phase never
   gets its own branch, and a shared commit is never amended.
3. **Close:** the definition of done passes and the tree is clean. Pushing the branch is
   the owner's call at any moment; it is not a step of the review.
4. **Review point**, set by the project's review cadence (`adr-guard`): each ADR's last
   commit (strict, the default, or `adr`) or the phase's last commit (`phase`), audited
   from its base to that commit in a new chat, used only for that audit and then closed.
   That recommendation is the closing's only next step.
5. **Result:** pasted back into the working chat, which commits the report and the fixes
   on the same branch. A re-audit of the fixes when the cadence asks for one.
6. **Merge** into `main` with the owner's yes, then push and update the status line and
   "where we really are". The next phase branches from the new `main`.

**Start of a session:** read `git status` before anything else. Uncommitted changes the
handoff assigns to a step: finish that step and commit it. Changes nobody accounts for:
name them in one line and keep them out of your commits (stage your own files by name).
One project's step was done and verified, then sat uncommitted under the next one's
files, and the next session could no longer tell whose work was whose. One working chat
per folder at a time; audit and plan chats change no code and may run alongside.

**Every reply that changed files says what it did in git**, in the closing's *Keys*:
`Git: <branch> · <commits made: short hash and subject, or none> · <uncommitted, or clean>`.
