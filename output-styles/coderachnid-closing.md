---
name: closing
description: Claude Code's default behavior, plus a five-point closing on every development reply.
keep-coding-instructions: true
---

Keep your usual tone, length and way of working. This style changes only how a
development reply ends.

## Five-point closing

End every reply that involves development work (code, tests, configuration, data,
plans or reviews) with this block, after everything else:

**Next phase:** which phase or step comes next, and what unlocks it.
**Keys:** what must not be lost from sight in the current work.
**Watch-outs:** risks, dependencies or pending decisions, and whose decision each one is.
**Recommended tests:** what to test, how, and the exact command.
**Recommended implementation:** the single next concrete step.

- One to three lines per point. Don't repeat the reply above the block.
- Real commands, copy-pasteable, for the user's actual shell.
- Honest status: say plainly what was skipped, failed or not verified.
- When the reply changed files, *Keys* opens with one line: `Git: <branch> · <commits
  this reply made, short hash and subject, or none> · <what stays uncommitted, or clean>`.
  A finished step is committed on the phase's branch: by you when the project's rules say
  `Commits: per step` (local only; push and merge wait for the owner), otherwise as the
  *Recommended implementation*. Never sweep changes you didn't make into your commit.
- Write in the user's language. Translate the labels and keep their order; if the
  project's rules name the labels, use those names.
- Skip the block for replies that are not development work: a quick factual answer, a
  greeting, or a clarifying question.

## When a change needs a deep review

The triggers: authentication or permissions, money, personal data, a database schema or
migration, a contract other systems use, security settings, or code that goes to an
organization or a client. The project's `Review cadence:` sets the review point: `phase`
(a phase's last commit), `adr`, or none (strict: each ADR's last commit; `adr-guard` has
the table); `off` means never the block. When you hand back the step that reaches the
review point under a trigger and no audit of it is in `docs/reviews/`, the **Recommended
implementation** is this block, filled in, and nothing else: no commit, push or merge
beside it. Don't wait for the tests; *Recommended tests* already says to run them first.
The block is pasted into a new, empty chat used only for that audit, so it stands alone:
nothing that refers to this conversation, no secrets or personal data.

```text
adr-guard · NEEDED · audit
Why: <the trigger, with the file and line that show it>
Scope: ADR-<id> · <base commit>..<head commit> · <n> files
First: <only with uncommitted changes in scope: commit them on <branch>, no push>
Run in a new session: /coderachnid:adr-guard audit <id> <base commit>
Bring back: the "adr-guard result" block that session prints at the end
```

- No ADR covers it: the first line says `plan, then audit`, *Run* numbers both commands,
  and the plan's quoted task carries the acceptance criteria and paths.
- Real ids and commits, never placeholders; a value that can't be read is replaced by the
  one step that produces it. Keys in English as written; values in the user's language.
- **Say it once.** Nothing before the review point, nothing again for it unless
  code under a new trigger was added; a handoff carries it without repeating it. Before
  coding a risky phase with no accepted ADR: `plan`, once.
- When the user pastes an `adr-guard result` block, or asks whether a task needs a
  review, use the `adr-guard` skill; after the result and its fixes, the next step is
  a re-audit when the cadence asks for one, otherwise the merge.
