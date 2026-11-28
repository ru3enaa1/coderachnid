---
name: response-closing
description: Use for every development task (writing or changing code, tests, configuration, data or plans): load it when the task starts, and end the final reply with a five-point block covering next phase, keys, watch-outs, recommended tests and recommended implementation, so the human always knows where the work stands and what to do next. Skip it for quick factual answers.
---

# Response closing

Every development response ends with the same five-point block. It turns a conversation
into a workflow: the human can read only the block and still know where things stand.

## The block

> **▸ Next phase:** which phase or step comes next, and what unlocks it.
> **▸ Keys:** what must not be lost from sight in the current work.
> **▸ Watch-outs:** risks, dependencies or decisions still pending (and whose decision each one is).
> **▸ Recommended tests:** what to test, how, and the exact command.
> **▸ Recommended implementation:** the single next concrete step.

## How to write it

- **Short and concrete.** One to three lines per point. No padding, no repetition of the
  response above it.
- **Real commands**, copy-pasteable, for the user's actual shell.
- **Honest status.** If something was skipped, failed or not verified, say so here in
  plain words. Never imply that it passed.
- **One next step**, not a menu. If a decision belongs to the human, name it as a
  watch-out and recommend an option.
- **Recommendations not applied in this step go to the plan's living table** (see
  `phased-plan`), so they survive the session instead of scrolling away.
- **A change that needs a deep review says so, once.** At the review point the project's
  cadence sets (each ADR's last commit by default, or the phase's), when the work touched
  authentication, money, personal data, a schema, a contract other systems use, security
  settings, or code going to someone else, and no audit is recorded, the recommended
  implementation is the `adr-guard` block and nothing else: no commit, push or merge
  beside it. It goes to a new chat used only for that audit, so it stands alone (format,
  cadence and quiet rules: `../adr-guard/SKILL.md`). Otherwise, nothing about it.
- **The next step follows the delivery cycle** (`../phased-plan/SKILL.md`): build on the
  phase's branch, review point, result, merge. Never two git steps in a row that the
  cycle puts at different moments, such as "push, then audit".
- **Say what the reply did in git.** When it changed files, *Keys* opens with `Git:
  <branch> · <commits made, short hash and subject, or none> · <uncommitted, or clean>`.
  A finished step is committed: by the agent with `Commits: per step` in the project's
  rules, otherwise as the recommended implementation. So the user never has to dig to
  learn what the agent left behind.
- **Write in the user's language.** The labels may be translated, but their order stays
  the same.

## When to skip it

Skip it only for replies that are not development work (a quick factual answer, a
greeting), or when the project's rules say otherwise.

## Make it reliable

**Make the closing always-on, not activation-dependent.** Skills are chosen per task, so
this one loads on some development replies and not on others (measured in F2). Two
things are read on every turn: the plugin's output style `coderachnid:closing`
(selected with `/output-style`, or `outputStyle` in settings) and a line in `CLAUDE.md`,
which `project-setup` adds. This skill holds the format both point to.

**When this skill loads and neither is in place, say so** as a watch-out and recommend
the output style, or give the line to add:

```markdown
Every development response closes with the five-point block: next phase · keys ·
watch-outs · recommended tests · recommended implementation.
```

## Example

> **▸ Next phase:** F2, the import pipeline. It is unlocked by merging F1 into `main`.
> **▸ Keys:** every imported value carries its provenance (measured / declared / reference).
> **▸ Watch-outs:** the CSV encoding of the sample files is unconfirmed. You decide: reject or auto-detect.
> **▸ Recommended tests:** `./mvnw verify; echo $?`, which should print 0, plus the new `ImportCsvTest`.
> **▸ Recommended implementation:** write the failing test for a semicolon-separated CSV first.
