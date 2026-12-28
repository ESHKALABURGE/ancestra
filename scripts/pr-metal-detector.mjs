#!/usr/bin/env node
/**
 * Project Ancestra — Deterministic PR "Metal Detector" (v2 — Opus-Hardened)
 *
 * Zero-dependency Node 20+ automated safety gate run locally and in GitHub Actions
 * on every pull request into `develop` or `main`.
 *
 * Hardened Checks:
 *  1. Branch safety (only `develop` may merge into `main`)
 *  2. Secret, key, .env/.dev.vars/.envrc/.npmrc, commit-history & forbidden-identity scan
 *     (scans up to 5 MB including UTF-16/NUL-stripped text, EVERY commit in PR range,
 *      AND commit author/committer emails — zero hardcoded private identities in source!)
 *  3. Repo hygiene via `git ls-files -s` (blocks symlinks 120000, submodules 160000,
 *     Trojan Source bidi control chars, and files > 5 MB — including broken symlinks!)
 *  4. JSON / JSONC validation (comment-tolerant for tsconfig/vscode; strict for content/*.json)
 *  5. DECISIONS.md append-only integrity (detects edits, deletions, AND duplicate D-XX spoofing;
 *     fails closed if base ref is unreadable unless --allow-missing-base is passed)
 *  6. Single Source of Truth (D-57/D-58) anti-drift on changed Markdown docs + link verification
 *  7. Automatic package.json script runner (typecheck, test, validate:content, validate:assets)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync, spawnSync } from "node:child_process";
import {
  DECISIONS_DIR_REL,
  DECISION_FILENAME_RE,
  validateDecisionFiles,
} from "./build-decisions-index.mjs";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const BIDI_RE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F]/;

export function parseArgs(argv) {
  const args = {
    root: process.cwd(),
    baseRef: process.env.BASE_REF || "origin/develop",
    baseBranch: process.env.BASE_BRANCH || "",
    headBranch: process.env.HEAD_BRANCH || "",
    allowMissingBase: false,
    requireForbiddenIdentities: false,
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root" && argv[i + 1]) args.root = path.resolve(argv[++i]);
    else if (a === "--base-ref" && argv[i + 1]) args.baseRef = argv[++i];
    else if (a === "--base-branch" && argv[i + 1]) args.baseBranch = argv[++i];
    else if (a === "--head-branch" && argv[i + 1]) args.headBranch = argv[++i];
    else if (a === "--allow-missing-base") args.allowMissingBase = true;
    else if (a === "--require-forbidden-identities") args.requireForbiddenIdentities = true;
    else if (a === "--json") args.json = true;
  }
  return args;
}

function getGitIndexEntries(root) {
  try {
    const out = execSync("git ls-files -s -z", { cwd: root, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    const entries = [];
    for (const rec of out.split("\0")) {
      if (!rec) continue;
      const tabIdx = rec.indexOf("\t");
      if (tabIdx === -1) continue;
      const meta = rec.slice(0, tabIdx).trim().split(/\s+/);
      const file = rec.slice(tabIdx + 1);
      entries.push({ mode: meta[0], sha: meta[1], file });
    }
    return entries;
  } catch {
    return null;
  }
}

function getChangedFiles(root, baseRef) {
  try {
    const out = execSync(`git diff --no-renames -z --name-only ${baseRef}...HEAD`, {
      cwd: root,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    });
    return out.split("\0").filter(Boolean);
  } catch {
    return null;
  }
}

export function loadForbiddenIdentities({ envValue = process.env.FORBIDDEN_IDENTITIES, localPath = null } = {}) {
  const rawParts = [];
  if (envValue && envValue.trim()) {
    rawParts.push(...envValue.split(/[\n,]+/));
  } else {
    const candidate = localPath || path.join(os.homedir(), ".gemini/config/ancestra-forbidden-identities.txt");
    if (fs.existsSync(candidate)) {
      rawParts.push(...fs.readFileSync(candidate, "utf8").split(/[\n,]+/));
    }
  }
  return rawParts
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith("#"));
}

export function checkBranchFlow({ baseBranch, headBranch }) {
  const errors = [];
  if (baseBranch === "main" && headBranch && headBranch !== "develop") {
    errors.push(
      `Direct PR into 'main' from '${headBranch}' is blocked — only 'develop' may merge into 'main' (CLAUDE.md).`
    );
  }
  return {
    id: "branch-flow",
    title: "Branch Flow Safety",
    passed: errors.length === 0,
    details: errors.length === 0 ? "Target branch follows develop -> main workflow." : errors.join(" "),
    errors,
  };
}

const SECRET_REGEXES = [
  { name: "Private Key Block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "GitHub Token", re: /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{22,})\b/ },
  { name: "OpenAI/Anthropic Key", re: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}\b/ },
  { name: "Stripe Secret Key", re: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "Google OAuth Secret", re: /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/ },
  { name: "Resend API Key", re: /\bre_[A-Za-z0-9]{20,}\b/ },
  { name: "Convex Deploy Key", re: /\b(?:prod|dev):[a-z0-9-]{3,}\|[A-Za-z0-9+/=_-]{20,}\b/ },
  { name: "AWS Access Key", re: /\bAKIA[0-9A-Z]{16}\b/ },
];

const FORBIDDEN_FILE_PATTERNS = [
  /(^|\/)\.env($|\.(?!example$))/,
  /(^|\/)\.dev\.vars$/,
  /(^|\/)\.envrc$/,
  /(^|\/)\.npmrc$/,
  /\.pem$/i,
  /\.p12$/i,
  /\.key$/i,
  /(^|\/)id_rsa($|\.)/i,
];

function decodeScannableText(buf) {
  // Handle UTF-16LE/BE or binary files with embedded NUL bytes instead of skipping them!
  const nulCount = buf.filter((b) => b === 0).length;
  if (nulCount > 0 && nulCount > buf.length * 0.15) {
    return buf.toString("utf16le").replace(/\0/g, "") + "\n" + buf.toString("utf8").replace(/\0/g, "");
  }
  return buf.toString("utf8").replace(/\0/g, "");
}

function scanTextForSecrets(text, label, forbiddenIdentities, errors) {
  for (const pat of SECRET_REGEXES) {
    if (pat.re.test(text)) {
      errors.push(`${pat.name} detected in ${label}`);
    }
  }
  const lower = text.toLowerCase();
  for (const ident of forbiddenIdentities) {
    if (lower.includes(ident.toLowerCase())) {
      errors.push(`Forbidden identity match detected in ${label}`);
    }
  }
}

export function checkSecretsAndIsolation(root, files, options = {}) {
  const errors = [];
  const forbiddenIdentities =
    options.forbiddenIdentities ?? loadForbiddenIdentities({ envValue: options.forbiddenIdentitiesEnv });

  if (options.requireForbiddenIdentities && forbiddenIdentities.length === 0) {
    errors.push("FORBIDDEN_IDENTITIES is required in strict mode but was empty/missing (fail-closed).");
  }

  const selfSkip = new Set(["scripts/pr-metal-detector.mjs", "scripts/test-metal-detector.mjs"]);

  for (const rel of files) {
    if (FORBIDDEN_FILE_PATTERNS.some((re) => re.test(rel))) {
      errors.push(`Forbidden secret/env file tracked in repo: ${rel}`);
      continue;
    }
    if (selfSkip.has(rel)) continue;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const lstat = fs.lstatSync(abs);
    if (lstat.isSymbolicLink() || lstat.size > MAX_FILE_BYTES) continue;
    const text = decodeScannableText(fs.readFileSync(abs));
    scanTextForSecrets(text, rel, forbiddenIdentities, errors);
  }

  // Scan EVERY commit patch & author/committer email in the PR range (catches add-then-delete leaks!)
  if (options.baseRef && !options.skipCommitHistoryScan) {
    try {
      const emails = execSync(`git log --format=%H%x09%ae%x09%ce ${options.baseRef}..HEAD`, {
        cwd: root,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      }).trim();
      for (const line of emails.split("\n").filter(Boolean)) {
        const [sha, ae, ce] = line.split("\t");
        for (const ident of forbiddenIdentities) {
          const low = ident.toLowerCase();
          if ((ae || "").toLowerCase().includes(low) || (ce || "").toLowerCase().includes(low)) {
            errors.push(`Forbidden author/committer email detected in commit ${sha.slice(0, 7)}`);
          }
        }
      }

      const patches = execSync(
        `git log -p --no-renames --unified=0 ${options.baseRef}..HEAD -- . ':!scripts/pr-metal-detector.mjs' ':!scripts/test-metal-detector.mjs'`,
        { cwd: root, encoding: "utf8", maxBuffer: 25 * 1024 * 1024, stdio: ["pipe", "pipe", "pipe"] }
      );
      const addedLines = patches
        .split("\n")
        .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
        .map((l) => l.slice(1))
        .join("\n");
      if (addedLines) {
        scanTextForSecrets(addedLines, `commit range (${options.baseRef}..HEAD)`, forbiddenIdentities, errors);
      }
    } catch {
      if (!options.allowMissingBase) {
        errors.push(`Unable to scan commit history range '${options.baseRef}..HEAD' (fail-closed).`);
      }
    }
  }

  const deduped = [...new Set(errors)];
  return {
    id: "secrets-and-isolation",
    title: "Zero Secrets, History & Identity Isolation",
    passed: deduped.length === 0,
    details:
      deduped.length === 0
        ? `Scanned ${files.length} file(s) + PR commit range cleanly (${forbiddenIdentities.length} custom identity guard(s) active).`
        : deduped.join(" | "),
    errors: deduped,
  };
}

export function checkRepoHygiene(root, files, gitEntries = null) {
  const errors = [];
  if (gitEntries) {
    for (const e of gitEntries) {
      if (e.mode === "120000") errors.push(`Forbidden symlink tracked in git index (mode 120000): ${e.file}`);
      if (e.mode === "160000") errors.push(`Forbidden git submodule tracked in index (mode 160000): ${e.file}`);
    }
  }
  const selfSkip = new Set(["scripts/pr-metal-detector.mjs", "scripts/test-metal-detector.mjs"]);
  for (const rel of files) {
    const abs = path.join(root, rel);
    let lstat;
    try {
      lstat = fs.lstatSync(abs);
    } catch {
      continue;
    }
    if (lstat.isSymbolicLink()) {
      errors.push(`Forbidden symlink present in workspace: ${rel}`);
      continue;
    }
    if (lstat.size > MAX_FILE_BYTES) {
      const mb = (lstat.size / (1024 * 1024)).toFixed(2);
      errors.push(`File exceeds 5 MB limit (${mb} MB): ${rel}`);
      continue;
    }
    if (!selfSkip.has(rel) && lstat.size <= 1_000_000) {
      const buf = fs.readFileSync(abs);
      if (!buf.includes(0) && BIDI_RE.test(buf.toString("utf8"))) {
        errors.push(`Invisible/bidi Unicode control character detected (Trojan Source guard) in ${rel}`);
      }
    }
  }
  const deduped = [...new Set(errors)];
  return {
    id: "repo-hygiene",
    title: "Repo Hygiene (No Symlinks, Submodules, Bidi, or >5 MB)",
    passed: deduped.length === 0,
    details: deduped.length === 0 ? "Zero symlinks/submodules/bidi characters; all files <= 5 MB." : deduped.join(" | "),
    errors: deduped,
  };
}

export function stripJsonComments(raw) {
  // Comment & trailing-comma stripper safe for strings (used ONLY for tsconfig/jsconfig/.vscode/*.json)
  let out = "";
  let inStr = false;
  let escape = false;
  let inLine = false;
  let inBlock = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    const next = raw[i + 1];
    if (inLine) {
      if (c === "\n") {
        inLine = false;
        out += c;
      }
      continue;
    }
    if (inBlock) {
      if (c === "*" && next === "/") {
        inBlock = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      out += c;
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === "/" && next === "/") {
      inLine = true;
      i++;
    } else if (c === "/" && next === "*") {
      inBlock = true;
      i++;
    } else {
      out += c;
    }
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

function isJsoncAllowed(rel) {
  const base = path.basename(rel);
  return (
    /^tsconfig.*\.json$/i.test(base) ||
    /^jsconfig.*\.json$/i.test(base) ||
    rel.endsWith(".jsonc") ||
    /(^|\/)\.vscode\/[^/]+\.json$/i.test(rel)
  );
}

export function checkJsonFiles(root, files) {
  const errors = [];
  let checked = 0;
  for (const rel of files) {
    if (!rel.endsWith(".json") && !rel.endsWith(".jsonc")) continue;
    const abs = path.join(root, rel);
    let lstat;
    try {
      lstat = fs.lstatSync(abs);
    } catch {
      continue;
    }
    if (lstat.isSymbolicLink()) continue;
    checked++;
    try {
      const raw = fs.readFileSync(abs, "utf8");
      JSON.parse(isJsoncAllowed(rel) ? stripJsonComments(raw) : raw);
    } catch (err) {
      errors.push(`Invalid JSON in ${rel}: ${err.message}`);
    }
  }
  return {
    id: "json-valid",
    title: "Valid JSON & JSONC Data Files",
    passed: errors.length === 0,
    details: errors.length === 0 ? `Validated ${checked} JSON/JSONC file(s).` : errors.join(" | "),
    errors,
  };
}

function resolveComparisonBase(root, baseRef) {
  try {
    const mb = execSync(`git merge-base ${baseRef} HEAD`, {
      cwd: root,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
    if (mb) return mb;
  } catch {
    // Fall back to baseRef when shallow or detached history has no merge-base.
  }
  return baseRef;
}

export function checkDecisionsAppendOnly(root, baseRef, options = {}) {
  const errors = [];
  const abs = path.join(root, "DECISIONS.md");
  if (!fs.existsSync(abs)) {
    return {
      id: "decisions-append-only",
      title: "DECISIONS.md Append-Only Integrity",
      passed: false,
      details: "DECISIONS.md is missing!",
      errors: ["DECISIONS.md is missing."],
    };
  }
  let baseContent = options.overrideBaseContent ?? null;
  if (baseContent === null) {
    try {
      const cmpBase = resolveComparisonBase(root, baseRef);
      baseContent = execSync(`git show ${cmpBase}:DECISIONS.md`, {
        cwd: root,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch {
      if (options.allowMissingBase) {
        return {
          id: "decisions-append-only",
          title: "DECISIONS.md Append-Only Integrity",
          passed: true,
          details: `Base ref '${baseRef}' unavailable (--allow-missing-base).`,
          errors: [],
        };
      }
      return {
        id: "decisions-append-only",
        title: "DECISIONS.md Append-Only Integrity",
        passed: false,
        details: `Cannot read '${baseRef}:DECISIONS.md' (fail-closed; fetch full history).`,
        errors: [`Cannot read '${baseRef}:DECISIONS.md'.`],
      };
    }
  }

  const parseRowsStrict = (txt, label) => {
    const map = new Map();
    for (const line of txt.split("\n")) {
      const m = line.match(/^\|\s*(D-\d+)\s*\|/);
      if (!m) continue;
      if (map.has(m[1])) {
        errors.push(`Duplicate decision ID ${m[1]} detected in ${label} (append-only spoofing guard).`);
      }
      map.set(m[1], line.trim());
    }
    return map;
  };

  const baseRows = parseRowsStrict(baseContent, `${baseRef}:DECISIONS.md`);
  const currRows = parseRowsStrict(fs.readFileSync(abs, "utf8"), "DECISIONS.md");
  for (const [id, oldRow] of baseRows.entries()) {
    if (!currRows.has(id)) {
      errors.push(`Historical decision ${id} was deleted from DECISIONS.md.`);
    } else if (currRows.get(id) !== oldRow) {
      errors.push(`Historical decision ${id} was modified in DECISIONS.md (append a new D-XX row instead).`);
    }
  }

  return {
    id: "decisions-append-only",
    title: "DECISIONS.md Append-Only Integrity",
    passed: errors.length === 0,
    details:
      errors.length === 0
        ? `All ${baseRows.size} historical decision rows intact (${currRows.size} total, zero duplicates).`
        : errors.join(" | "),
    errors,
  };
}

export function checkDecisionFiles(root, baseRef, options = {}) {
  const validation = validateDecisionFiles(root);
  const errors = [...validation.errors];

  let baseDecisionFiles = options.overrideBaseDecisionFiles ?? null;
  if (baseDecisionFiles === null) {
    try {
      const cmpBase = resolveComparisonBase(root, baseRef);
      const out = execSync(`git ls-tree -r --name-only ${cmpBase} -- ${DECISIONS_DIR_REL}`, {
        cwd: root,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
      baseDecisionFiles = out
        .split("\n")
        .map((s) => s.trim())
        .filter((f) => f && DECISION_FILENAME_RE.test(path.posix.basename(f)));
    } catch {
      if (options.allowMissingBase) {
        baseDecisionFiles = [];
      } else {
        baseDecisionFiles = [];
      }
    }
  }

  const currentSet = new Set(validation.files);
  for (const oldFile of baseDecisionFiles) {
    if (!currentSet.has(oldFile)) {
      errors.push(`Historical decision file '${oldFile}' was deleted (add a new dated file with 'replaces:' instead).`);
    }
  }

  return {
    id: "decision-files-adr",
    title: "One-File-Per-Decision (docs/decisions/) Integrity",
    passed: errors.length === 0,
    details:
      errors.length === 0
        ? `Validated ${validation.decisions.length} decision file(s) under ${DECISIONS_DIR_REL}/ (zero deleted history).`
        : errors.join(" | "),
    errors,
  };
}

export function checkSingleSourceOfTruth(root, allFiles, changedFiles = null) {
  const errors = [];
  if (allFiles.includes("docs/OPEN_QUESTIONS.md") || fs.existsSync(path.join(root, "docs/OPEN_QUESTIONS.md"))) {
    errors.push("Forbidden duplicate file 'docs/OPEN_QUESTIONS.md' exists (removed by D-57).");
  }

  const stalePatterns = [
    { label: "OPEN_QUESTIONS.md reference", re: /OPEN_QUESTIONS\.md/ },
    { label: "old Next.js stack reference", re: /\bNext\.js\b/ },
    { label: "old Supabase stack reference", re: /\bSupabase\b/ },
    { label: "old Vercel stack reference", re: /\bVercel\b/ },
  ];

  const staleScope = changedFiles ? changedFiles.filter((f) => f.endsWith(".md")) : allFiles.filter((f) => f.endsWith(".md"));
  for (const rel of staleScope) {
    if (rel === "DECISIONS.md") continue;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs) || fs.lstatSync(abs).isSymbolicLink()) continue;
    const text = fs.readFileSync(abs, "utf8");
    for (const pat of stalePatterns) {
      if (pat.re.test(text)) {
        errors.push(`Stale ${pat.label} found in ${rel} (D-57 Single Source of Truth rule).`);
      }
    }
  }

  let linksChecked = 0;
  for (const rel of allFiles) {
    if (!rel.endsWith(".md")) continue;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs) || fs.lstatSync(abs).isSymbolicLink()) continue;
    const text = fs.readFileSync(abs, "utf8");
    const dir = path.dirname(abs);
    const linkRe = /\[[^\]]+\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g;
    let m;
    while ((m = linkRe.exec(text)) !== null) {
      const target = m[1];
      if (/^(https?:|mailto:|file:|conversation:|sidecar:)/i.test(target)) continue;
      linksChecked++;
      const resolved = path.resolve(dir, target);
      if (!fs.existsSync(resolved)) {
        errors.push(`Broken Markdown link in ${rel} -> ${target}`);
      }
    }
  }

  return {
    id: "single-source-of-truth",
    title: "Single Source of Truth (D-57) & Valid Links",
    passed: errors.length === 0,
    details:
      errors.length === 0
        ? `Checked ${staleScope.length} changed Markdown doc(s) for drift and verified ${linksChecked} internal link(s).`
        : errors.join(" | "),
    errors,
  };
}

export function checkProjectScripts(root) {
  const pkgPath = path.join(root, "package.json");
  if (!fs.existsSync(pkgPath)) {
    return {
      id: "code-tests",
      title: "App Typecheck & Unit Tests",
      passed: true,
      appTestsConfigured: false,
      details: "No package.json yet (pre-scaffold M0 — app tests not active yet; auto-runs once #9 lands).",
      errors: [],
    };
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const scripts = pkg.scripts || {};
  const toRun = ["typecheck", "test", "validate:content", "validate:assets"].filter((s) => Boolean(scripts[s]));
  if (toRun.length === 0) {
    return {
      id: "code-tests",
      title: "App Typecheck & Unit Tests",
      passed: false,
      appTestsConfigured: false,
      details: "package.json exists but defines no typecheck/test scripts (fail-closed).",
      errors: ["package.json must define at least typecheck or test scripts."],
    };
  }
  const pm = fs.existsSync(path.join(root, "pnpm-lock.yaml")) ? "pnpm" : "npm";
  const errors = [];
  for (const s of toRun) {
    const res = spawnSync(pm, ["run", s], { cwd: root, stdio: "pipe", encoding: "utf8" });
    if (res.status !== 0) {
      const tail = (res.stderr || res.stdout || "").trim().split("\n").slice(-5).join(" ");
      errors.push(`'${pm} run ${s}' failed (exit ${res.status}): ${tail}`);
    }
  }
  return {
    id: "code-tests",
    title: "App Typecheck & Unit Tests",
    passed: errors.length === 0,
    appTestsConfigured: true,
    details: errors.length === 0 ? `Passed: ${toRun.join(", ")}.` : errors.join(" | "),
    errors,
  };
}

export function runMetalDetector(options) {
  const root = options.root || process.cwd();
  const gitEntries = options.gitEntries ?? getGitIndexEntries(root);
  const files = options.files || (gitEntries ? gitEntries.map((e) => e.file) : []);
  const changedFiles = options.changedFiles ?? getChangedFiles(root, options.baseRef);

  const checks = [
    checkBranchFlow(options),
    checkSecretsAndIsolation(root, files, options),
    checkRepoHygiene(root, files, gitEntries),
    checkJsonFiles(root, files),
    checkDecisionsAppendOnly(root, options.baseRef, options),
    checkDecisionFiles(root, options.baseRef, options),
    checkSingleSourceOfTruth(root, files, changedFiles),
    checkProjectScripts(root),
  ];
  return { passed: checks.every((c) => c.passed), checks };
}

const isMain =
  process.argv[1] &&
  fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
if (isMain) {
  const args = parseArgs(process.argv);
  const result = runMetalDetector(args);
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(result.passed ? "✅ METAL DETECTOR PASSED" : "❌ METAL DETECTOR FAILED");
    for (const c of result.checks) {
      console.log(`- ${c.passed ? "✅" : "❌"} ${c.title}: ${c.details}`);
    }
  }
  process.exit(result.passed ? 0 : 1);
}
