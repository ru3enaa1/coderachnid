<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" width="220" alt="coderachnid: a hand-drawn spider sticker with an amber code bracket on its back">
  </picture>
</p>

<h1 align="center">coderachnid</h1>

<p align="center"><em>It feels the thread before it snaps.</em></p>

<p align="center">
  <img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fru3enaa1%2Fcoderachnid%2Fmain%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=3a3f47" alt="version">
  <img src="https://img.shields.io/badge/skills-15-3a3f47" alt="skills: 15">
  <img src="https://img.shields.io/badge/hooks-opt--in%20plugin-3a3f47" alt="hooks: opt-in plugin">
  <img src="https://img.shields.io/badge/plugin-Claude%20Code-3a3f47" alt="plugin: Claude Code">
  <img src="https://img.shields.io/badge/license-MIT-3a3f47" alt="license: MIT">
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" width="100%" alt="A spider web drawn over code, with one amber thread vibrating where the flaw is. Security from the first line, tests that can actually fail, data that never touches the original, phases done once and closed clean.">
  </picture>
</p>

You know the loop. The agent writes three hundred lines and they run. Two days later you
are back, spending prompts on the auth check it skipped, the test that could never fail,
the migration that had no backup.

coderachnid gives your agent the sense to feel those threads **before** it writes. Each
phase is done once, done right, and closed with a short note on where your project
stands and what comes next.

**New here?** The [getting-started guide](docs/GETTING-STARTED.md) walks a project from
an empty folder to its first release, stage by stage, with what to type at each one.

## Built for tight budgets. Useful on any.

It was shaped with the $20 monthly plan in mind, where usage limits reset every few
hours and every do-over spends part of a window you then have to wait out. The same
discipline pays off on any plan.

- **Right the first time.** Security, tests and data safety are part of writing the
  code, not a review pass you pay for later.
- **One pass per phase.** A phased plan with frozen scope, so the agent finishes a stage
  before it starts the next one.
- **A project that explains itself.** Every development response ends with five points:
  the next phase, the keys of what was done, what to watch, the tests to run and the
  recommended next step. After a break, you know exactly where you are.

## Sifted, not dumped

There's a joke about AI-built apps: they are like poorly sifted cement. Everything is
dumped in at once, lumps and all, and when you press it into the mold it cracks and
leaves holes. Code written with discipline is like well-sifted cement: it spreads evenly
and sets dense and solid.

The model is already intelligent. What it lacks is **memory of what went wrong before**
and **the reflex to check instead of assume**. Most rules in this plugin were paid for in
a real project: a test that passed while the feature was broken, a backup that didn't
restore, a process kill that took down another app, a "zero violations" report from a
check that captured nothing. The rest come from what well-known engineers published:
each cites its source and is marked as anticipated until a project confirms it.

## The senses

| Skill | Activates when | What it adds |
|---|---|---|
| `security-first` | Code touches untrusted input or sensitive data (any endpoint, form, upload, import, auth), each phase, every commit | Threat modeling fitted to the real threat model, trust boundaries, secret handling, security tests as acceptance criteria, vulnerability scans before packaging, a pre-commit checklist |
| `precise-code` | Writing or changing code | Read before change, a working loop drawn from what well-known engineers published (understand first, data first, the simplest version as oracle, small steps), no truncation, comments that explain *why*, reproducible outputs (own seeded generator, canonical inputs, byte-identical documents), dependencies vetted the day they enter, data files treated as code |
| `tests-that-bite` | A bug is reported or fixed, writing tests, deciding "done" | Failing test before the fix, positive controls (also for every automated review check), mutation testing read as questions and per class, golden files, tests on the project's real content, negative cases that can actually fail |
| `safe-database` | Migrations, schema changes, data fixes, test runs | Backup → migrate → test → verify; disposable test databases; cleanup by id |
| `blind-spots` | Editing or reviewing CSS and layout, server templates, generated documents or PDFs, build files or scripts; before saying work is done | The traps agents repeatedly fall into, and the check for each |
| `phased-plan` | Planning, starting or closing a phase | One ordered plan, frozen scope, one branch per phase, sub-steps with a test the owner can run, product intent turned into checks, a living table of recommendations |
| `response-closing` | Development work (made always-on by the output style below) | Five points: next phase, keys, watch-outs, tests, next step |
| `pitfall-log` | Debugging something that behaved unexpectedly, or a fix that already failed | Turns each mistake into a dated rule with the check that catches it |
| `project-setup` | Starting a project or adopting coderachnid | Rules file, plan, ADR folder, database layout and project guards from templates |
| `sourced-data` | The product shows prices, statistics, research or rules people rely on | A primary source, date and range for every figure; "no source, no number" |
| `handoff` | The conversation has grown long, or you want to continue in a fresh session | A short handoff file so `/clear` costs nothing and the next session picks up the thread |
| `market-research` | Only when you run `/coderachnid:market-research` (no cost in other sessions) | The idea framed as a problem, people already describing it in open communities, products that already earn money from it, market size, the top ten problems, competitors on a positioning map with the free position, every figure and quote sourced, ending in a verdict per claim and the riskiest assumptions with their tests |
| `offer` | Only when you run `/coderachnid:offer` (no cost in other sessions) | A one-sentence value proposition, three price tiers anchored to competitor prices, a guarantee you can honor, the cheapest test of the offer, and the promises the product must never make |
| `adr-guard` | You ask whether a task needs a deep review, code is about to go to an organization or a client, or a change touches authentication, money, personal data, schemas, public APIs or security settings | A read-only triage that names the exact command when it's worth it; then, only when you run it, ADRs with checkable clauses before coding (`plan`) and an evidence-backed audit of compliance, damage and security after (`audit`) |
| `product-brief` | Only when you run `/coderachnid:product-brief` (no cost in other sessions) | A structured PRD (what is being built, for whom and where, the problem, core features and how each works, stories with acceptance criteria, data and threats, frozen MVP scope) and a design brief with a mockup prompt for your design tool |

Stack-specific knowledge lives in each skill's `references/` and is loaded only when the
task needs it: Windows shells, Java/Spring, Node and TypeScript (Vite, Vitest), Docker
Compose, server-side templates and HTMX, web frontend, installable web apps and generated
art, documents rendered to screen and PDF, SQLite, MySQL and PostgreSQL, what a web
server and its proxy answer outside your code, apps served on the user's own machine,
desktop apps (a native window, the installer, the
release), vulnerability scans and release artifacts, importing a customer's file, AI
model integration, data files written by people (YAML, JSON), reproducible outputs, the
ways a test passes without proving anything, engineering craft with its sources, demand
signals and how to read revenue estimates, the structure of a PRD, ADRs with checkable
clauses and the lenses of a deep audit, and an editorial design direction for product
pages.

## Guards for your project

`project-setup` copies ready-made guards into your project. Each one passes or fails by
its exit code, and each was proven to fail on a known-bad case before shipping.

| Guard | What it proves |
|---|---|
| `check-forbidden-phrases.sh` | No promise your product must never make appears in user-facing text |
| `check-line-endings.sh` | Files compared byte for byte are pinned to LF and have no CRLF on disk |
| `run-checked.sh` | A build or test command's real exit code, not the one a pipe or a red console shows |
| `backup-before-migrate.sh` | A verified backup exists before a migration runs (SQLite or MySQL) |

## Install

From a terminal, inside the folder of the project that will use it:

```sh
claude plugin marketplace add ru3enaa1/coderachnid
claude plugin install coderachnid@coderachnid --scope local
```

- **`--scope local` turns it on for this project only.** Without it, the plugin is
  installed for every project (`--scope user`), and every session there reads its skill
  descriptions.
- **The terminal app also has these commands as `/plugin …`.** Some IDE extensions don't
  offer `/plugin`; the `claude` CLI always works. The VS Code extension ships one inside
  its own folder when `claude` isn't on your `PATH`.
- **Updating takes two steps,** inside the project:

  ```sh
  claude plugin marketplace update coderachnid
  claude plugin update coderachnid@coderachnid --scope local
  ```

  The first only refreshes the catalog: the installed plugin keeps its old version
  until the second runs.
- **A local install is tied to the folder's path.** After renaming or moving the folder,
  run the install again inside it.

To try a local clone without installing:

```sh
git clone https://github.com/ru3enaa1/coderachnid
claude --plugin-dir ./coderachnid
```

## Use

Twelve skills activate on their own when the task matches their description; you can
also ask for one by name ("use safe-database before this migration"). The three
discovery skills run only when you type their command, so they cost nothing in other
sessions.

In order: install it in the project → discovery (`market-research`, `offer`,
`product-brief`) → `project-setup` → build phase by phase with `phased-plan`, while the
other skills step in on their own → `handoff` between long sessions → release. Each
stage, with the commands to type and what you get:
**[the getting-started guide](docs/GETTING-STARTED.md)**.

For a change where a mistake is expensive (code delivered to an organization, money,
personal data, a schema, a public API), `adr-guard` is the sixth sense: when such a
phase reaches its last commit it tells you, once, why a deep review is worth it, with the
complete command for a new session. `/coderachnid:adr-guard plan` writes the ADRs with
checkable clauses before the code; `/coderachnid:adr-guard audit` checks the code against
them afterwards and never approves with a gap in its coverage. The audit ends with a
standard `adr-guard result` block; paste it back where you were working and that session
picks up the thread from the report. Every phase follows one delivery cycle (branch,
commits, review point, fixes, merge), and a `Review cadence:` line in your rules file sets
how often to audit: strict by default (per ADR, re-auditing critical fixes), per ADR,
per phase for a demo, or off. Each audit runs in its own new chat. With `Commits: per
step`, each finished step is committed by the agent, and every reply says what it did in
git.

### The five-point closing

Skills load per task, so the five-point closing on **every** development reply comes
from the plugin's output style. It keeps Claude Code's default behavior and tone and adds
only the closing. Select it once:

- in one project: `"outputStyle": "coderachnid:closing"` in the project's
  `.claude/settings.local.json` (the `/output-style` command, where your Claude Code
  has it, saves the same setting);
- in every project: the same line in `~/.claude/settings.json`.

Prefer not to change your output style? Add this line to the project's `CLAUDE.md`
instead (`project-setup` adds it for you):

```markdown
Every development response closes with the five-point block: next phase · keys ·
watch-outs · recommended tests · recommended implementation.
```

On a capped plan, every enabled skill's description is read in every session. Install
the plugin only in the projects that use it, and switch it off in one of them with
`claude plugin disable coderachnid@coderachnid --scope local` (`enable` turns it back on).

### Keep long sessions light: `coderachnid-relay`

Every message re-reads the whole conversation, so long sessions get expensive. The
optional second plugin in this repository keeps the thread in a short handoff file
instead: past a token threshold it asks Claude to write the handoff, you type `/clear`,
and the next session starts with the handoff loaded. It also warns before resuming a
large conversation whose cache has expired, and keeps every compaction summary.

```sh
claude plugin install coderachnid-relay@coderachnid --scope local
```

Details, settings and an optional status line with your five-hour usage:
[plugins/relay/README.md](plugins/relay/README.md).

### Start with evidence: the discovery chain

Before building, three commands take an idea to requirements the code can start from,
each by hand and in its own session:

```
/coderachnid:market-research "idea or problem" "customer" "industry" "regions"
/coderachnid:offer "product"
/coderachnid:product-brief "product"
```

They write `docs/MARKET.md` (the idea validated claim by claim, with sourced evidence),
`docs/OFFER.md` (what you sell and how to test it), `docs/PRD.md` (the requirements)
and `docs/BRIEF.md` (the design direction and a mockup prompt). The PRD becomes the
plan's frozen scope before F0. Your own logo, typefaces and references always win over
the brief's proposal. What each command does, and what it asks of you:
[the guide, stage 1](docs/GETTING-STARTED.md#stage-1--discovery-one-command-per-session).

## How it is checked

- **Activation:** every skill that activates on its own has cases, in English and
  Spanish, for tasks that should trigger it and tasks that should not, run with
  `claude plugin eval` (`evals/`).
- **Value:** cases that compare the same task with and without the plugin, to keep only
  what changes the result.
- **Documents:** `offer` and `product-brief` are graded on the files they write, by
  graders that first had to pass a known-good document and fail a known-bad one
  (`evals/chain/`). On a fictional product each delivered every section in 2 of 2 runs,
  where a loose prompt for the same documents covered 10% (offer) and 32% (PRD and
  brief). `market-research` needs live web search, so it is tried on real projects
  instead; the chain's first real run shaped the current version.
- **Audits:** `adr-guard` audits one clean and three defective implementations of a
  fictional service, each defect first proven real with a probe. It found every planted
  defect and never blocked the clean one, 8 of 8 runs; its triage gave the complete
  recommendation block 4 of 4 times and stayed quiet 2 of 2. In real two-turn sessions
  the block appeared once and was not repeated, and a pasted result block was acted on
  from its report (`evals/adr-guard/`).
- **Guards:** `guards/tests/test-guards.sh` plants a violation for every rule of every
  guard and fails if any guard lets it through.

## Design principles

1. **Three layers.** *Senses* (skills) say what to do and why. *Guards* (tests, scripts,
   architecture rules) prove it was done. *Templates* give every project the same shape.
   Instructions alone are suggestions; the guards make them rules.
2. **Every rule says where it comes from:** a real failure, or a published source. It
   carries its reason and points to a check, and a rule no project has confirmed yet is
   marked as anticipated.
3. **Load only what's needed.** Short skills, with detail in `references/`, to keep the
   agent's context clean.
4. **No hooks by default.** Nothing runs on every turn unless you opt in; the hooks live
   in the separate `coderachnid-relay` plugin.
5. **Measured, not assumed.** Skills are measured for when they fire and for what they
   change; what can't be measured yet says so and is tried on real projects.
6. **Vendor-neutral.** Patterns, not products.

## What it is not

- Not a code generator or a framework.
- Not a substitute for reading the code. It makes the agent read more, not less.
- Not tied to one language. The core skills are language-agnostic; stack references grow
  with contributions.

## Contributing

New pitfalls are welcome when they were confirmed in a real project. Generalize them,
attach the check that catches them, and see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
