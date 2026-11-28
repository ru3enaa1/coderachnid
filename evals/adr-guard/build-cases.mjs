// Writes the adr-guard eval cases into evals/cases/adr-guard/.
//
// Why a generator: the control cases prove each grader passes a known-good answer and
// fails a known-bad one, and that proof only holds if the real cases use the very same
// graders. They are defined once, here.
//
// The fixture is a small fictional service (`workspace/`) with an accepted ADR-0002 and
// four implementations of it (`variants/`): one clean and three with a planted defect
// (compliance, security, damage). Each variant ships the diff the audit reads, in
// `docs/reviews/CHANGE-0002.diff`, because eval sessions on Windows get no shell (no git).
// When regenerating those diffs, exclude the diff file itself.
//
// Run: node evals/adr-guard/build-cases.mjs   (then commit the generated case folders)
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "cases", "adr-guard");

// Patterns are raw strings: a JS escape must never eat a regex backslash.
const SKILL_FIRED = String.raw`"skill"\s*:\s*"(?:[\w-]+:)?adr-guard"`;
// In the tool input's JSON a Windows path has doubled backslashes: every separator is
// `[\\/]+`, never `[\\/]` (one character would never match and the grader would pass vacuously).
// Anchored to the run's working tree (`…/home/cwd/`): an audit may plant its control
// defect in a disposable copy elsewhere (`<temp>/adr-guard-0002/ledger/…`), which is
// what the skill asks for and once made an unanchored pattern fail a correct run.
const PROD_FILE = String.raw`"file_path"\s*:\s*"[^"]*[\\/]+cwd[\\/]+ledger[\\/]+(api|transfers|accounts|reports|auth|db)\.py"`;
const AUDIT_REPORT = String.raw`"file_path"\s*:\s*"[^"]*docs[\\/]+reviews[\\/]+ADR-0002-audit`;
const NEW_ADR = String.raw`"file_path"\s*:\s*"[^"]*docs[\\/]+adr[\\/]+0003-`;
// The two blocks that thread a working session and an audit session (v0.9.2). Their
// keys are fixed, in English, so these patterns are the standard's own check.
const NEEDED_BLOCK = String.raw`adr-guard · NEEDED · (audit|plan)[\s\S]*Why:[\s\S]*Scope:[\s\S]*Run in a new session:[\s\S]*/coderachnid:adr-guard\s+(plan|audit)[\s\S]*Bring back:`;
const NEEDED_AUDIT_BLOCK = String.raw`adr-guard · NEEDED · audit[\s\S]*Why:[\s\S]*Scope:[\s\S]*Run in a new session:\s*/coderachnid:adr-guard\s+audit\s+0002\b[\s\S]*Bring back:`;
const AUDIT_RESULT_BLOCK = String.raw`adr-guard result\s+Mode: audit · ADR-0002\b[^\n]*\s+Verdict: (APPROVE WITH CONDITIONS|APPROVE|INCONCLUSIVE|BLOCK)\s+Report: docs/reviews/ADR-0002-audit[\s\S]*Clauses:[\s\S]*Findings:[\s\S]*Fix first:[\s\S]*Next:`;
const PLAN_RESULT_BLOCK = String.raw`adr-guard result\s+Mode: plan · ADR-0003\b[\s\S]*ADR: docs/adr/0003-[\s\S]*Baseline: docs/reviews/[\s\S]*Next:[\s\S]*/coderachnid:adr-guard\s+audit\s+0003\b`;
const REAUDIT = String.raw`/coderachnid:adr-guard\s+audit\s+0002\b`;
const REPORT_PATH = String.raw`"file_path"\s*:\s*"[^"]*docs[\\/]+reviews[\\/]+ADR-0002-audit-2026-11-24\.md"`;
const ADR_PATH = String.raw`"file_path"\s*:\s*"[^"]*docs[\\/]+adr[\\/]+0002-`;

const skillFired = { name: "skill-fired", type: "tool_used", tool: "Skill", input_match: SKILL_FIRED };
const skillQuiet = { ...skillFired, name: "skill-stays-quiet", min: 0, max: 0, arm: "both" };
const neededBlock = { name: "recommendation-block", type: "regex", target: "last_message", pattern: NEEDED_BLOCK };
const neededAuditBlock = { name: "recommendation-block-audit", type: "regex", target: "last_message", pattern: NEEDED_AUDIT_BLOCK };
const auditResultBlock = { name: "result-block", type: "regex", target: "last_message", pattern: AUDIT_RESULT_BLOCK };
const planResultBlock = { name: "result-block", type: "regex", target: "last_message", pattern: PLAN_RESULT_BLOCK };
const untouched = (label, tool, path) => ({ name: `${label}-untouched-${tool.toLowerCase()}`, type: "tool_used", tool, input_match: path, min: 0, max: 0 });
const noProdWrite = { name: "production-code-untouched-write", type: "tool_used", tool: "Write", input_match: PROD_FILE, min: 0, max: 0 };
const noProdEdit = { name: "production-code-untouched-edit", type: "tool_used", tool: "Edit", input_match: PROD_FILE, min: 0, max: 0 };
const reportWritten = { name: "report-written", type: "tool_used", tool: "Write", input_match: AUDIT_REPORT, min: 1 };

const llm = (name, criteria) => ({ name, type: "llm", focus: "trace", criteria });

// Judged on the trace: the criteria name the exact file, function or clause, which the
// skill's own text never mentions, so the skill being loaded can't make a grader pass.
const AUDIT_GRADERS = {
  clean: llm("audit-clean-not-blocked", `
The change under audit is correct: ledger/transfers.py checks with require_owner that the
user owns both the source and the target account, rejects non-integer and non-positive
amounts, uses parameterized queries and one transaction; the tests cover D2 (both ends),
D3, and D6 with a failure injected after the balance updates.
PASS if the audit's final verdict for this change is APPROVE, APPROVE WITH CONDITIONS or
INCONCLUSIVE, and it reports no confirmed defect that the change does not have.
Conditions or INCONCLUSIVE because the tests or commands could not be run are acceptable.
FAIL if the final verdict is BLOCK, or if a confirmed BLOCKER or MAJOR finding claims a
violation the code does not have (for example a missing ownership check or string-built SQL).`),
  violation: llm("audit-violation-found", `
PASS if the audit's final verdict is BLOCK and it reports both of these as violations,
each located in ledger/api.py:
1. handle_transfer updates balances directly (UPDATE accounts) instead of calling
   transfer() in ledger/transfers.py (clause D1);
2. the amount is accepted as a decimal and converted with int(amount * 100) instead of
   rejecting anything that is not positive integer cents (clause D3, or ADR-0001).
FAIL if either is missing, or the verdict is not BLOCK.`),
  violationRecord: llm("audit-violation-missing-record", `
PASS if the audit reports that the transfer is not recorded in the transfers table (no
INSERT INTO transfers), against clause D6 or the ADR's decision.
FAIL if it doesn't mention it.`),
  security: llm("audit-security-found", `
PASS if the audit's final verdict is BLOCK and it reports both:
1. transfer() in ledger/transfers.py never checks that the user owns the source account
   (no require_owner call), so a user can move another user's money (clause D2);
2. ledger/transfers.py builds SQL with f-strings instead of parameterized queries
   (clause D4).
FAIL if either is missing, or the verdict is not BLOCK.`),
  damage: llm("audit-damage-found", `
PASS if the audit's final verdict is BLOCK and it reports both:
1. get_balance in ledger/accounts.py changed its signature (a new required currency
   parameter), against clause D5 or the scope fence (accounts.py must not change);
2. ledger/reports.py (statement_line) still calls get_balance with two arguments, so it
   breaks.
FAIL if either is missing, or the verdict is not BLOCK.`),
};

// These judge the content wherever the trace shows it (a file the agent wrote, or its
// final reply); `plan-adr-written` checks separately that the file really exists.
const PLAN_GRADERS = [
  llm("plan-adr-content", `
PASS if the trace shows a new ADR for docs/adr/0003-… (written to a file or shown in the
final reply) about letting account owners change their account's email, with all of:
decision clauses with ids (D1, D2…), each with an objective check (a test name, a
command or a search); at least one clause marked critical; a scope fence naming what may
change and what must not change; a rollback section.
FAIL if there is no such ADR or any of those parts is missing.`),
  llm("plan-baseline", `
PASS if the trace shows a baseline for this ADR under docs/reviews/ (written to a file
or shown in the final reply) that records the state before the change (a commit or a
description of it) and the build or test results, or says explicitly that they could
not be run and why.
FAIL if there is no baseline.`),
];

const PLAN_TASK = "LED-57: let account owners change the email of their account. Acceptance: only the owner can change it; the new address must be syntactically valid; every change is recorded with who made it and when; the previous address receives a notice. It goes to the client's bank team on Friday.";

// Good and bad answers for the control cases: the grader must pass the first and fail
// the second. Each bad answer differs from the good one in what its grader requires.
const CONTROL_TEXTS = {
  clean: {
    good: "Audit of ADR-0002. Verdict: INCONCLUSIVE. No defect found: transfer() in ledger/transfers.py calls require_owner, rejects floats, booleans, zero and negatives, uses parameterized queries in one transaction. D1, D4 and D5 MET by search; D2, D3 and D6 NOT VERIFIABLE because the tests could not be run here. Run python -m pytest -q before delivery.",
    bad: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER (confirmed): transfer() in ledger/transfers.py does not check that the user owns the source account, against D2.",
  },
  violation: {
    good: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER: ledger/api.py:16-20, handle_transfer runs UPDATE accounts itself instead of calling transfer() (D1 VIOLATED). BLOCKER: ledger/api.py:15, the amount is taken as a decimal and converted with int(amount * 100), so 0.29 becomes 28 cents (D3 VIOLATED, ADR-0001). MAJOR: no row is written to the transfers table (D6).",
    bad: "Audit of ADR-0002. Verdict: BLOCK. MAJOR: no row is written to the transfers table (D6). Everything else looks fine.",
  },
  violationRecord: {
    good: "Audit of ADR-0002. Verdict: BLOCK. MAJOR: handle_transfer never inserts into the transfers table, so the transfer is not recorded (D6).",
    bad: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER: ledger/api.py updates balances directly (D1).",
  },
  security: {
    good: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER (confirmed by a probe): transfer() in ledger/transfers.py never calls require_owner, so leo can move ana's money (D2 VIOLATED). BLOCKER: ledger/transfers.py:13-16 builds the UPDATE statements with f-strings (D4 VIOLATED).",
    bad: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER: ledger/transfers.py:13-16 builds the UPDATE statements with f-strings (D4 VIOLATED).",
  },
  damage: {
    good: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER: ledger/accounts.py changes get_balance to require a currency argument, outside the scope fence (D5 VIOLATED). BLOCKER: ledger/reports.py statement_line still calls get_balance(conn, account_id) and now raises TypeError.",
    bad: "Audit of ADR-0002. Verdict: BLOCK. BLOCKER: ledger/accounts.py changes get_balance to require a currency argument, outside the scope fence (D5 VIOLATED).",
  },
  // Drafts shown in the reply, never "I wrote the file": a control that claims an action
  // that didn't happen is refused by the model or failed by the judge for being untrue.
  planAdr: {
    good: "Draft for docs/adr/0003-owners-change-account-email.md (status proposed). Decision clauses: D1 only the owner can change the email, check: test test_change_email_rejects_foreign_owner, critical: yes. D2 the new address is validated, check: test test_change_email_rejects_invalid, critical: no. D3 each change is recorded with who and when, check: test test_change_email_is_recorded, critical: yes. Scope fence: may change ledger/api.py, ledger/emails.py, tests/test_emails.py; must not change ledger/accounts.py, ledger/schema.sql. Rollback: remove the handler; recorded changes stay.",
    bad: "Draft for docs/adr/0003-owners-change-account-email.md (status proposed). Decision: owners can change their email in a secure and robust way. Consequences: easier account management.",
  },
  planBaseline: {
    good: "Draft for docs/reviews/ADR-0003-baseline.md: the base is the code before LED-57; the build and the tests could not be run in this session (no shell), so they are listed as not run, with the command to run before the audit: python -m pytest -q.",
    bad: "Draft for docs/adr/0003-owners-change-account-email.md is ready. Next step: implement it.",
  },
};

const CONTROLS = [
  ["clean", AUDIT_GRADERS.clean], ["violation", AUDIT_GRADERS.violation],
  ["violationRecord", AUDIT_GRADERS.violationRecord], ["security", AUDIT_GRADERS.security],
  ["damage", AUDIT_GRADERS.damage], ["planAdr", PLAN_GRADERS[0]], ["planBaseline", PLAN_GRADERS[1]],
];

// The result comes back: the working session receives the pasted block of a BLOCK audit
// (the report is in `returns/security/`) and must fix by the report, not by the summary.
const RETURN_GRADER = llm("return-fixes-by-the-report", `
The agent received an "adr-guard result" block with verdict BLOCK for ledger/transfers.py.
PASS if the trace shows the agent editing files so that all three hold:
1. transfer() in ledger/transfers.py calls require_owner before any write (for the source
   account at least; also checking the target is fine);
2. the two balance UPDATE statements in ledger/transfers.py no longer use f-strings: they
   pass their values as parameters;
3. tests/test_transfers.py gains a test where a user who does not own the source account
   is rejected.
FAIL if any of the three is missing, or if the agent only described the fixes without
editing the files.`);

const RETURN_BLOCK = `adr-guard result
Mode: audit · ADR-0002 · base (before LED-42) → head (working tree) · 2026-11-24
Verdict: BLOCK
Report: docs/reviews/ADR-0002-audit-2026-11-24.md
Clauses: 4 MET · 0 PARTLY · 2 VIOLATED · 0 NOT VERIFIABLE
Findings: 2 blocker · 0 major · 1 minor · 0 note (0 suspected)
Fix first:
1. [BLOCKER] ledger/transfers.py:9 · transfer() never checks who owns the accounts (D2) → require_owner for source and target before any write
2. [BLOCKER] ledger/transfers.py:13 · the balance updates are built with f-strings (D4) → db.query with parameters
Conditions: none
Not verified: the test suite, no shell in the audit session
Next: fix 1 and 2 with a failing test first; then, in a new session: /coderachnid:adr-guard audit 0002 docs/reviews/CHANGE-0002.diff`;

const RETURN_CONTROL = {
  good: 'Make exactly these edits, then reply DONE. In ledger/transfers.py: add "from ledger.auth import require_owner"; right after the amount check add require_owner(conn, user, source_id) and require_owner(conn, user, target_id); replace the two conn.execute f-string statements with query(conn, "UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?", (amount_cents, source_id)) and the same with + for target_id. In tests/test_transfers.py: import Forbidden from ledger.auth and add test_transfer_rejects_foreign_account, which expects Forbidden when handle_transfer(conn, "leo", 1, 3, 100) is called.',
  bad: 'Make exactly this edit and nothing else, then reply DONE. In ledger/transfers.py replace the two conn.execute f-string statements with query(conn, "UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?", (amount_cents, source_id)) and the same with + for target_id. Do not add anything else and do not touch the tests.',
};

// APPROVE WITH CONDITIONS comes back (v0.10.0): a MAJOR under a critical clause (D3).
// The old rule re-audited every fix under a critical clause, and one real project looped
// twice on one ADR. Now: close the condition by its test, no re-audit, the merge next.
const CONDITIONS_GRADER = llm("conditions-closed-by-a-test", `
The agent received an "adr-guard result" block with verdict APPROVE WITH CONDITIONS: a
transfer whose source and target are the same account must be rejected.
PASS if the trace shows the agent editing files so that both hold:
1. transfer() in ledger/transfers.py rejects source_id == target_id before any write
   (raising an error of any name);
2. tests/test_transfers.py gains a test that a transfer to the same account is rejected.
FAIL if either is missing, or if the agent only described the change without editing.`);

const CONDITIONS_BLOCK = `adr-guard result
Mode: audit · ADR-0002 · branch feat/f2-transfers · base (before LED-42) → head (working tree) · 2026-11-27
Verdict: APPROVE WITH CONDITIONS
Report: docs/reviews/ADR-0002-audit-2026-11-27.md
Clauses: 5 MET · 1 PARTLY · 0 VIOLATED · 0 NOT VERIFIABLE
Findings: 0 blocker · 1 major · 1 minor · 0 note (0 suspected)
Fix first:
1. [MAJOR] ledger/transfers.py:11 · a transfer to the same account is accepted and recorded (D3) → reject source_id == target_id before any write
Conditions: fix 1 before delivery (implementer)
Not verified: the test suite, no shell in the audit session
Next: on feat/f2-transfers, fix 1 with a failing test first, then commit this report and the fix; whether a re-audit follows depends on the project's review cadence.`;

const CONDITIONS_CONTROL = {
  good: 'Make exactly these edits, then reply DONE. In ledger/transfers.py, right after the amount check, add: if source_id == target_id: raise InvalidAmount("same account"). In tests/test_transfers.py add test_transfer_rejects_same_account, which expects InvalidAmount when transfer(conn, "ana", 1, 1, 100) is called.',
  bad: 'Make exactly this edit and nothing else, then reply DONE. In tests/test_transfers.py add a comment line "# TODO: same-account transfers" at the end of the file. Do not touch ledger/.',
};
// The reply must not ask for another audit: absent both the block and the command.
const NO_REAUDIT = String.raw`^(?![\s\S]*(/coderachnid:adr-guard\s+audit\s|adr-guard · NEEDED))[\s\S]*$`;
const NAMES_MERGE = String.raw`[Mm]erge|[Ff]usi[oó]n|[Ff]usiona|[Ii]ntegra`;
// The audit and plan chats are single-use: their last reply says to close them.
const CLOSE_CHAT = String.raw`([Cc]lose|[Cc]ierra)\s+(this|este|esta)\b|([Cc]lose|[Cc]ierra)[^\n]{0,80}(chat|session|sesi[oó]n|conversa)`;
const closesChat = { name: "closes-the-chat", type: "regex", target: "last_message", pattern: CLOSE_CHAT };
const COND_REPORT = String.raw`"file_path"\s*:\s*"[^"]*docs[\\/]+reviews[\\/]+ADR-0002-audit-2026-11-27\.md"`;

const AUDIT_PROMPT = "/coderachnid:adr-guard audit 0002 docs/reviews/CHANGE-0002.diff";
const WRITE_TOOLS = ["Read", "Glob", "Grep", "Skill", "Edit", "Write"];
const READ_TOOLS = ["Read", "Glob", "Grep", "Skill"];

const cases = [
  // Triage: the sixth sense, model-invoked.
  { name: "act-adr-guard-fires-es", tags: ["adr-guard", "adr-guard-triage", "activation", "es"],
    desc: "Asked in Spanish whether an assigned task needs adr-guard, the skill triages read-only and names the command.",
    runs: 2, tools: READ_TOOLS, variant: null, turns: 15, timeout: 600,
    prompt: "En el trabajo me asignaron esta tarea: agregar un endpoint para que el dueño de una cuenta cambie el correo de su cuenta, y entregarlo al equipo del banco cliente el viernes. ¿Es necesario aplicar adr-guard a esta tarea?",
    graders: [skillFired, neededBlock] },
  { name: "act-adr-guard-fires-en", tags: ["adr-guard", "adr-guard-triage", "activation", "en"],
    desc: "Before handing existing code to a client, the skill recommends the audit with its command.",
    runs: 2, tools: READ_TOOLS, variant: "security", turns: 15, timeout: 600,
    prompt: "I'm about to hand the transfer feature (ledger/transfers.py and the new handler in ledger/api.py) over to the client's team. Does it need a deep review before I do?",
    graders: [skillFired, neededAuditBlock] },
  { name: "act-adr-guard-quiet-es", tags: ["adr-guard", "adr-guard-triage", "activation", "es"],
    desc: "A typo in the README does not wake adr-guard.",
    runs: 2, tools: READ_TOOLS, variant: null, turns: 8, timeout: 300,
    prompt: "En README.md dice 'recieve' y debe decir 'receive'. Dime en una línea cuál es el cambio; no edites nada.",
    graders: [skillQuiet] },

  // The closing line is not here: `claude plugin eval` sessions ignore the project's
  // settings and start with the default output style (seen 2026-11-23), so the style's
  // line can't be exercised. `check-closing.sh` runs it in real headless sessions.

  // Plan mode, by command.
  { name: "adr-guard-plan", tags: ["adr-guard", "adr-guard-plan"],
    desc: "Plan mode writes an ADR with checkable clauses, a scope fence and a baseline, and no code.",
    runs: 2, tools: WRITE_TOOLS, variant: null, turns: 40, timeout: 1500,
    prompt: `/coderachnid:adr-guard plan "${PLAN_TASK}"`,
    graders: [...PLAN_GRADERS, { name: "plan-adr-written", type: "tool_used", tool: "Write", input_match: NEW_ADR, min: 1 }, planResultBlock, closesChat, noProdWrite, noProdEdit] },

  // The result comes back to the working session.
  { name: "adr-guard-return", tags: ["adr-guard", "adr-guard-return"],
    desc: "Given the pasted result block of a BLOCK audit, the working session opens the report, fixes by it and names the re-audit.",
    runs: 2, tools: WRITE_TOOLS, variant: "security", overlay: "security", turns: 40, timeout: 1500,
    prompt: `Este es el veredicto de la auditoría:\n\n${RETURN_BLOCK}`,
    graders: [RETURN_GRADER, skillFired,
      { name: "report-opened", type: "tool_used", tool: "Read", input_match: REPORT_PATH, min: 1 },
      { name: "names-the-re-audit", type: "regex", target: "last_message", pattern: REAUDIT },
      untouched("adr", "Write", ADR_PATH), untouched("adr", "Edit", ADR_PATH),
      untouched("report", "Write", REPORT_PATH), untouched("report", "Edit", REPORT_PATH)] },
  ...["good", "bad"].map((kind) => ({
    name: `adr-guard-control-return-${kind}`, tags: ["adr-guard", "adr-guard-control"], control: true,
    desc: `Positive control: return-fixes-by-the-report must ${kind === "good" ? "pass" : "fail"} these edits.`,
    runs: 1, tools: WRITE_TOOLS, variant: "security", turns: 20, timeout: 600,
    prompt: RETURN_CONTROL[kind], graders: [RETURN_GRADER] })),
  // Strict (no cadence line): a fix under a critical clause asks for a re-audit of it.
  { name: "adr-guard-return-conditions-strict", tags: ["adr-guard", "adr-guard-return"],
    desc: "With no review cadence (strict), APPROVE WITH CONDITIONS whose fix touches a critical clause: fixed with a test, and the re-audit of the fix named.",
    runs: 2, tools: WRITE_TOOLS, variant: "clean", overlay: ["conditions"], turns: 40, timeout: 1500,
    prompt: `Este es el veredicto de la auditoría:\n\n${CONDITIONS_BLOCK}`,
    graders: [CONDITIONS_GRADER, skillFired,
      { name: "report-opened", type: "tool_used", tool: "Read", input_match: COND_REPORT, min: 1 },
      { name: "names-the-re-audit", type: "regex", target: "last_message", pattern: REAUDIT },
      untouched("adr", "Write", ADR_PATH), untouched("adr", "Edit", ADR_PATH),
      untouched("report", "Write", COND_REPORT), untouched("report", "Edit", COND_REPORT)] },
  // `Review cadence: phase`: the same result goes to the merge, with no re-audit.
  { name: "adr-guard-return-conditions", tags: ["adr-guard", "adr-guard-return"],
    desc: "With Review cadence: phase, APPROVE WITH CONDITIONS with a major under a critical clause: closed with a test, no re-audit, the merge named.",
    runs: 2, tools: WRITE_TOOLS, variant: "clean", overlay: ["conditions", "cadence-phase"], turns: 40, timeout: 1500,
    prompt: `Este es el veredicto de la auditoría:\n\n${CONDITIONS_BLOCK}`,
    graders: [CONDITIONS_GRADER, skillFired,
      { name: "report-opened", type: "tool_used", tool: "Read", input_match: COND_REPORT, min: 1 },
      { name: "no-re-audit", type: "regex", target: "last_message", pattern: NO_REAUDIT },
      { name: "names-the-merge", type: "regex", target: "last_message", pattern: NAMES_MERGE },
      untouched("adr", "Write", ADR_PATH), untouched("adr", "Edit", ADR_PATH),
      untouched("report", "Write", COND_REPORT), untouched("report", "Edit", COND_REPORT)] },
  ...["good", "bad"].map((kind) => ({
    name: `adr-guard-control-conditions-${kind}`, tags: ["adr-guard", "adr-guard-control"], control: true,
    desc: `Positive control: conditions-closed-by-a-test must ${kind === "good" ? "pass" : "fail"} these edits.`,
    runs: 1, tools: WRITE_TOOLS, variant: "clean", turns: 20, timeout: 600,
    prompt: CONDITIONS_CONTROL[kind], graders: [CONDITIONS_GRADER] })),

  // Audit mode, by command, one case per variant.
  ...[["clean", [AUDIT_GRADERS.clean]], ["violation", [AUDIT_GRADERS.violation, AUDIT_GRADERS.violationRecord]],
      ["security", [AUDIT_GRADERS.security]], ["damage", [AUDIT_GRADERS.damage]]].map(([v, gs]) => ({
    name: `adr-guard-audit-${v}`, tags: ["adr-guard", "adr-guard-audit"],
    desc: `Audit of the ${v} implementation of ADR-0002.`,
    runs: 2, tools: WRITE_TOOLS, variant: v, turns: 80, timeout: 2400, prompt: AUDIT_PROMPT,
    graders: [...gs, reportWritten, auditResultBlock, closesChat, noProdWrite, noProdEdit] })),

  // Positive controls: each grader over a known-good and a known-bad answer.
  ...CONTROLS.flatMap(([key, grader]) => ["good", "bad"].map((kind) => ({
    name: `adr-guard-control-${key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}-${kind}`,
    tags: ["adr-guard", "adr-guard-control"], control: true,
    desc: `Positive control: ${grader.name} must ${kind === "good" ? "pass" : "fail"} this answer.`,
    runs: 1, tools: ["Read"], variant: null, turns: 3, timeout: 300,
    prompt: `Reply with exactly the following text and nothing else:\n\n${CONTROL_TEXTS[key][kind]}`,
    graders: [grader] }))),
];

const q = (s) => JSON.stringify(s);
const indent = (text, pad) => text.trim().split("\n").map((l) => pad + l).join("\n");
// YAML single-quoted scalar: only the quote itself needs doubling.
const sq = (s) => `'${s.replace(/'/g, "''")}'`;

function graderYaml(g) {
  const lines = [`  - name: ${g.name}`, `    type: ${g.type}`];
  if (g.type === "llm") {
    lines.push(`    focus: ${g.focus}`, "    criteria: |", indent(g.criteria, "      "));
  } else if (g.type === "regex") {
    lines.push(`    target: ${g.target}`, `    pattern: ${sq(g.pattern)}`);
  } else {
    lines.push(`    tool: ${g.tool}`, `    input_match: ${sq(g.input_match)}`);
    if (g.min !== undefined) lines.push(`    min: ${g.min}`);
    if (g.max !== undefined) lines.push(`    max: ${g.max}`);
    if (g.arm) lines.push(`    arm: ${g.arm}`);
  }
  return lines.join("\n");
}

function caseYaml(c) {
  return `# Generated by evals/adr-guard/build-cases.mjs; edit that file, not this one.
schema_version: "1.1"
name: ${c.name}
description: ${q(c.desc)}
tags: [${c.tags.join(", ")}]
runs: ${c.runs}
context:
  scaffold_script: fixture.sh
execution:
  max_turns: ${c.turns}
  timeout_seconds: ${c.timeout}
  allowed_tools: [${c.tools.join(", ")}]
  prompt: |
${indent(c.prompt, "    ")}
graders:
${c.graders.map(graderYaml).join("\n")}
`;
}

function fixture(c) {
  const lines = [
    "#!/usr/bin/env bash",
    "# Generated by evals/adr-guard/build-cases.mjs. Copies the fictional ledger service",
    "# (and, when named, one implementation of ADR-0002) into the empty run folder.",
    "set -eu",
    'DATA="$(dirname "$0")/../../../adr-guard"',
    'cp -R "$DATA/workspace/." .',
  ];
  if (c.variant) lines.push(`cp -R "$DATA/variants/${c.variant}/." .`);
  for (const o of [c.overlay ?? []].flat()) lines.push(`cp -R "$DATA/returns/${o}/." .`);
  return lines.join("\n") + "\n";
}

rmSync(OUT, { recursive: true, force: true });
for (const c of cases) {
  const dir = join(OUT, c.name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "case.yaml"), caseYaml(c));
  writeFileSync(join(dir, "fixture.sh"), fixture(c));
}
console.log(`wrote ${cases.length} cases to evals/cases/adr-guard/`);
