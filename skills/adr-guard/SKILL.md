---
name: adr-guard
description: Use when the user asks whether a task, a change or a delivery needs an ADR or a deep review; when the user pastes an "adr-guard result" block from another session; before code is handed over to an organization, a client or another team; and when work changes authentication, permissions, money, personal data, a database schema or migration, a public API or security settings. Scans the task and the repository read-only and says, once and with its evidence, whether to run /coderachnid:adr-guard plan (ADRs with checkable clauses, before coding) or audit (an evidence-backed review of compliance, damage and security, after), with the complete command for a new session and what to bring back. Plan and audit run only when the user asks for them.
argument-hint: "[plan \"task\" | audit <ADR id> <base ref or diff file> [\"note\"]]"
arguments: [mode, subject, base]
---

# ADR guard

Decide before, audit after. For changes where a mistake is expensive: code delivered to an
organization or a client, code written mostly by AI agents, an MVP feature that handles
money, identity or personal data. The audit spends tokens on purpose; what it must never
do is leave a gap.

Requested: mode `$mode` · subject `$subject` · base `$base`.

## Which mode runs

| How it started | What runs |
|---|---|
| The user typed `/coderachnid:adr-guard plan "…"` or asked in words to plan the ADRs | **Plan:** read `references/plan.md` and follow it whole |
| The user typed `/coderachnid:adr-guard audit …` or asked in words to run the audit | **Audit:** read `references/audit.md` and follow it whole |
| The user pasted a block that starts with `adr-guard result` | **The result came back**, below |
| Anything else: a question about it, or you loaded this skill yourself | **Triage only**, below |

**Never start a plan or an audit on your own initiative.** Both write files, run the whole
build and spend many tokens; the user decides when. Loaded on your own, you triage and
recommend the command, nothing more.

## Triage: the sixth sense

### Read, never change

- **Allowed:** the task as the user gave it; `git status`, `git log --oneline -20`,
  `git diff --stat`, `git merge-base`, `git rev-parse`; the ADR folder (`docs/adr/` or the
  organization's own); `docs/reviews/`; the project's rules; the files the task touches.
- **Not allowed:** builds, tests, migrations, installs, network calls, writing, moving or
  deleting files, git commands that change state. Triage leaves the repository as it was.

### Triggers: any one is enough

1. The code goes to someone else: an organization, a client, another team's codebase.
2. Authentication, authorization, sessions or roles.
3. Money: payments, balances, prices, invoices, transfers, interest.
4. Personal or sensitive data collected, stored, exported, shared or logged.
5. A database schema change, a data migration, or a fix on real data.
6. A contract other systems consume: public API, event, file format, shared library.
7. Security settings, secrets, new dependencies, infrastructure or deploy configuration.
8. Several files written mostly by AI agents, about to be merged or delivered.

**Not needed:** docs or copy only · tests only · a refactor a passing suite shows unchanged
· a throwaway prototype · no trigger · a head already audited in `docs/reviews/`.

### Review cadence: how often

Read `Review cadence:` in the project's rules file. Without it, **strict**.

| Cadence | One audit per | Its review point | Re-audit the fixes after |
|---|---|---|---|
| *(none)*, strict | ADR | the last commit that implements it | a BLOCK, or any fix under a critical clause |
| `adr` | ADR | the last commit that implements it | a BLOCK |
| `phase` | phase, covering all its ADRs | the phase's last commit, before its merge | a BLOCK |
| `off` | nothing: no block, no `plan`; asked, `NOT NEEDED · cadence off` | — | — |

Strict is for an organization whose data matters; `phase` suits a demo (audited per ADR,
one ran seven audits in three days and was switched off). Never per file or sub-step.

### When to speak, and when to stay quiet

- **Certain or silent.** NEEDED only when a file, a line or the task's own words show the
  trigger. No "you might consider".
- **Before coding** a risky phase with no accepted ADR: recommend `plan`, once.
- **Until the review point: silent.** Sub-steps don't get a recommendation.
- **At the review point** (its last step handed back): the block, once, without waiting
  for the tests (the closing already says to run them first).
- **Not again for the same scope**, unless code under a new trigger was added. Once more
  only when the user says the code is going out and no result came back. Declined: one
  line at that moment instead of the block.
- **Asked directly, always answer**: the block, or `adr-guard · NOT NEEDED · <reason>`.
- **A handoff with an audit pending** carries the block in its next step; the reply that
  writes the handoff doesn't repeat it.

### The recommendation block

```text
adr-guard · NEEDED · audit
Why: <each trigger, with the file and line, or the task's words, that show it>
Scope: ADR-<id>[, ADR-<id>…] · <base commit>..<head commit> · <n> files
First: <only with uncommitted changes in scope: commit them on <branch>, no push>
Run in a new session: /coderachnid:adr-guard audit <id>[,<id>…] <base commit>
Bring back: the "adr-guard result" block that session prints at the end
```

- **The first line says which:** `audit`, `plan` (no ADR, code not written) or `plan,
  then audit` (code written, no ADR: a retroactive one). For the last, number both
  commands under *Run*.
- **The scope ends at a commit.** An audit of a tree that keeps changing proves nothing
  about what gets merged. Uncommitted changes in scope go in *First:*; without them, no
  *First:* line.
- **The block is the whole recommended next step.** No commit, push or merge beside it:
  what must come first is *First:*, and the merge comes after the result.
- **It is pasted into a new, empty chat** that runs only that command, prints the result
  and is closed. So it stands alone: no "as above" or "this conversation", no secret or
  personal data; ids, commits, paths and the quoted task carry everything.
- **The command is complete:** real ids and commits (the base is the baseline file's, or
  `git merge-base` with `main`), never a placeholder; a value that can't be read is
  replaced by the one step that produces it. For `plan`, the quoted task carries the
  acceptance criteria and paths; for `audit`, an optional quoted note says where to look
  hardest. **Keys stay in English as above**; values in the user's language.

## The result came back

The other session ends with a block that starts with `adr-guard result`; the user pastes
it here, and the thread continues:

1. **Open the report it names.** The block is the summary; the report is the evidence. No
   report at that path: say so and stop.
2. **Act on the verdict, on the same branch.** APPROVE: nothing to fix. APPROVE WITH
   CONDITIONS: do the conditions that are yours, list the human's. INCONCLUSIVE: run what
   the report lists as not verified, or ask the user to. BLOCK: blockers first, then
   majors, in the report's order. Each fix starts with a failing test and stays inside
   the scope fence; never a new branch, never an amend.
3. **Never edit the ADR or the report to make a finding go away.** Disagree with a
   finding? Show the user the evidence; they decide, and an amendment goes through `plan`.
4. **Commit the report with the fixes** on that branch (`docs: audit of ADR-<id>,
   <verdict>`, then one `fix:` per finding); a general finding also goes to `pitfall-log`.
5. **Re-audit as the cadence says** (table above), of the fixes alone: the block with the
   audited head as base, for yet another new chat. Otherwise each condition is closed by
   its test, and the next step is the merge, with the owner's yes.

## What the modes produce, and their rules

- **plan:** `docs/adr/NNNN-<title>.md` (*proposed*: clauses, a check each, a scope fence,
  rollback) and a baseline in `docs/reviews/`. **audit:** `docs/reviews/ADR-NNNN-audit-
  <date>.md` and a verdict: APPROVE, APPROVE WITH CONDITIONS, INCONCLUSIVE (a critical
  check could not run) or BLOCK. Both end with the `adr-guard result` block, and neither
  changes git state: no commit, switch, stash or push.
- **Evidence or it didn't happen:** every claim, a pass included, names a file and line,
  a command with its exit code, or a test. **The ADR is the contract:** a deviation is a
  proposed amendment for the human, never accepted silently.
- **Nothing leaves the machine** unless the user asks. **Say what it can't do:** a review
  can't prove bugs are absent (Dijkstra, 1970) nor replace the organization's sign-off.

> **Measured on a fictional service** (2026-11-28): triage 6/6, audits 8/8 closing their
> chat, BLOCK fixed 2/2, conditions re-audited under strict and not under `phase` 2/2
> each; real sessions: block alone, standalone, once, silent under `off`, kept by the
> handoff, 2/2 each. From Nygard (2011), Ford, Parsons and Kua (2017), field rules.

References: `references/plan.md` · `references/audit.md` (verdict rules) ·
`references/audit-lenses.md` · `references/review-report.md` (report, result block).
