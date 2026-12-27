#!/usr/bin/env node
/**
 * Project Ancestra — One-File-Per-Decision (ADR) Validator & DECISIONS.md Index Builder.
 *
 * Usage:
 *   node scripts/build-decisions-index.mjs          # Validates docs/decisions/*.md and updates DECISIONS.md
 *   node scripts/build-decisions-index.mjs --check  # Validates docs/decisions/*.md only (never edits files)
 *
 * Design:
 *   - Historical rows D-01..D-83 in DECISIONS.md remain 100% frozen above AUTO_START_MARKER.
 *   - Every new decision lives in its own file: docs/decisions/YYYY-MM-DD-<short-topic>.md
 *   - PRs ONLY add a new file in docs/decisions/ (never touching DECISIONS.md -> zero merge conflicts!).
 *   - On merge into develop, .github/workflows/sync-decisions-index.yml runs this script to refresh
 *     the auto-generated table inside DECISIONS.md automatically.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DECISIONS_DIR_REL = "docs/decisions";
export const AUTO_START_MARKER = "<!-- AUTO-GENERATED-DECISIONS:START -->";
export const AUTO_END_MARKER = "<!-- AUTO-GENERATED-DECISIONS:END -->";
export const DECISION_FILENAME_RE = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
export const VALID_STATUSES = new Set(["accepted", "proposed", "superseded"]);
const IGNORED_FILES = new Set(["README.md", "TEMPLATE.md"]);

function parseFrontmatter(text, relPath) {
  const errors = [];
  const normalized = text.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    return {
      meta: {},
      body: normalized,
      errors: [`${relPath}: missing YAML frontmatter block (must start with '---' and end with '---').`],
    };
  }

  const rawMeta = match[1];
  const body = match[2];
  const meta = {};

  for (const rawLine of rawMeta.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) {
      errors.push(`${relPath}: invalid frontmatter line '${line}'.`);
      continue;
    }
    const key = kv[1].toLowerCase();
    let val = kv[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1).trim();
    }
    meta[key] = val;
  }

  return { meta, body, errors };
}

function hasNonEmptySection(body, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*$`, "im");
  const m = re.exec(body);
  if (!m) return false;
  const after = body.slice(m.index + m[0].length);
  const nextHeading = after.search(/^##\s+/m);
  const sectionText = (nextHeading === -1 ? after : after.slice(0, nextHeading)).trim();
  return sectionText.length > 0;
}

export function parseDecisionFile(absPath, relPath) {
  const filename = path.posix.basename(relPath);
  const errors = [];
  const fnMatch = filename.match(DECISION_FILENAME_RE);
  if (!fnMatch) {
    errors.push(
      `${relPath}: filename must match YYYY-MM-DD-lowercase-kebab-slug.md (for example 2026-12-27-my-decision.md).`
    );
  }
  const fileDate = fnMatch ? fnMatch[1] : null;

  const text = fs.readFileSync(absPath, "utf8");
  const { meta, body, errors: fmErrors } = parseFrontmatter(text, relPath);
  errors.push(...fmErrors);

  for (const requiredKey of ["date", "owner", "status", "title", "summary"]) {
    if (!meta[requiredKey] || !meta[requiredKey].trim()) {
      errors.push(`${relPath}: missing required frontmatter field '${requiredKey}'.`);
    }
  }

  if (meta.date && !/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) {
    errors.push(`${relPath}: frontmatter 'date' must use YYYY-MM-DD format (got '${meta.date}').`);
  } else if (fileDate && meta.date && fileDate !== meta.date) {
    errors.push(`${relPath}: frontmatter date '${meta.date}' must match filename date '${fileDate}'.`);
  }

  const status = (meta.status || "").toLowerCase();
  if (meta.status && !VALID_STATUSES.has(status)) {
    errors.push(
      `${relPath}: invalid status '${meta.status}' (expected one of: ${[...VALID_STATUSES].join(", ")}).`
    );
  }

  if (!hasNonEmptySection(body, "Decision")) {
    errors.push(`${relPath}: must include a non-empty '## Decision' section.`);
  }
  if (!hasNonEmptySection(body, "Why")) {
    errors.push(`${relPath}: must include a non-empty '## Why' section.`);
  }

  return {
    file: relPath,
    filename,
    date: meta.date || fileDate || "",
    owner: meta.owner || "",
    status: status || "",
    title: meta.title || "",
    summary: meta.summary || "",
    replaces: meta.replaces || "",
    issues: meta.issues || "",
    errors,
  };
}

export function listDecisionFiles(root) {
  const dir = path.join(root, DECISIONS_DIR_REL);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && !IGNORED_FILES.has(f))
    .sort((a, b) => a.localeCompare(b))
    .map((f) => `${DECISIONS_DIR_REL}/${f}`);
}

export function validateDecisionFiles(root) {
  const files = listDecisionFiles(root);
  const decisions = [];
  const errors = [];

  for (const rel of files) {
    const abs = path.join(root, rel);
    const parsed = parseDecisionFile(abs, rel);
    decisions.push(parsed);
    errors.push(...parsed.errors);
  }

  return {
    passed: errors.length === 0,
    files,
    decisions,
    errors,
  };
}

function escapeCell(text) {
  return String(text || "")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim();
}

export function renderDecisionsSection(decisions) {
  const sorted = [...decisions].sort((a, b) => a.filename.localeCompare(b.filename));
  const lines = [
    AUTO_START_MARKER,
    "",
    "## New decisions (one file per decision under `docs/decisions/`)",
    "",
    "> **Do not edit below this line by hand.** Every new decision lives in its own file under [`docs/decisions/`](docs/decisions/README.md) (named `YYYY-MM-DD-<short-topic>.md`) so parallel pull requests never clash. GitHub Actions updates this table automatically whenever a pull request merges into `develop`.",
    "",
    "| Date | Decision | Owner | Status | File |",
    "|---|---|---|---|---|",
  ];

  if (sorted.length === 0) {
    lines.push("| — | _No individual decision files merged yet._ | — | — | [docs/decisions/README.md](docs/decisions/README.md) |");
  } else {
    for (const d of sorted) {
      const replacesNote = d.replaces ? ` *(Replaces: ${escapeCell(d.replaces)})*` : "";
      const decisionText = `**${escapeCell(d.title)}** — ${escapeCell(d.summary)}${replacesNote}`;
      lines.push(
        `| ${escapeCell(d.date)} | ${decisionText} | ${escapeCell(d.owner)} | ${escapeCell(d.status)} | [${d.filename}](${d.file}) |`
      );
    }
  }

  lines.push("", AUTO_END_MARKER);
  return lines.join("\n");
}

export function syncDecisionsIndex(root, { checkOnly = false } = {}) {
  const validation = validateDecisionFiles(root);
  if (!validation.passed) {
    return { passed: false, changed: false, ...validation };
  }

  if (checkOnly) {
    return { passed: true, changed: false, ...validation };
  }

  const decisionsMdPath = path.join(root, "DECISIONS.md");
  if (!fs.existsSync(decisionsMdPath)) {
    return {
      passed: false,
      changed: false,
      ...validation,
      errors: ["DECISIONS.md is missing at repo root."],
    };
  }

  const original = fs.readFileSync(decisionsMdPath, "utf8").replace(/\r\n/g, "\n");
  const renderedBlock = renderDecisionsSection(validation.decisions);

  let updated;
  const startIdx = original.indexOf(AUTO_START_MARKER);
  const endIdx = original.indexOf(AUTO_END_MARKER);

  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = original.slice(0, startIdx).trimEnd();
    const after = original.slice(endIdx + AUTO_END_MARKER.length).trim();
    updated = `${before}\n\n${renderedBlock}${after ? `\n\n${after}` : ""}\n`;
  } else if (startIdx !== -1 || endIdx !== -1) {
    return {
      passed: false,
      changed: false,
      ...validation,
      errors: ["DECISIONS.md has malformed AUTO-GENERATED-DECISIONS start/end markers."],
    };
  } else {
    updated = `${original.trimEnd()}\n\n${renderedBlock}\n`;
  }

  const changed = updated !== original;
  if (changed) {
    fs.writeFileSync(decisionsMdPath, updated, "utf8");
  }

  return { passed: true, changed, ...validation };
}

const isMain =
  process.argv[1] &&
  fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));

if (isMain) {
  const checkOnly = process.argv.includes("--check");
  const res = syncDecisionsIndex(process.cwd(), { checkOnly });
  if (!res.passed) {
    console.error("❌ Decision file validation failed:");
    for (const err of res.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  if (checkOnly) {
    console.log(`✅ Validated ${res.decisions.length} decision file(s) under ${DECISIONS_DIR_REL}/.`);
  } else {
    console.log(
      res.changed
        ? `✅ Updated DECISIONS.md index from ${res.decisions.length} decision file(s).`
        : `✅ DECISIONS.md index already up to date (${res.decisions.length} decision file(s)).`
    );
  }
}
