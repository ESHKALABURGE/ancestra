#!/usr/bin/env node
/**
 * Project Ancestra — Deterministic PR Risk-Tier Classifier (v3 — Team Pitch & Human Judgment Gate)
 *
 * Single canonical classifier used by BOTH GitHub Actions CI and the 24/7 PR Sentinel.
 *
 * Security & Team Pitch Invariants:
 *  - Fail-closed: loads `scripts/merge-policy.json` from the TRUSTED base branch
 *    (`--policy-ref origin/develop`). Never falls back to an untrusted PR copy unless
 *    `--allow-bootstrap` is explicitly passed.
 *  - ANY PR modifying `DECISIONS.md`, `docs/design/`, `docs/V1_PLAN.md`, `docs/MEETING_AGENDA.md`,
 *    `docs/briefs/`, `content/`, or `apps/web/public/assets/` is ALWAYS 🔴 RED LANE with
 *    `requiresTeamPitch: true`.
 *  - ANY PR linked to a non-code / human-judgment GitHub issue (`type: decide`, `type: agree`,
 *    `type: group vote`, `type: playtest`, `type: create`, `stuck`, `blocked`,
 *    `needs human decision`, `needs-pitch`) — OR missing a verified pure-code `type: build`
 *    issue — is ALWAYS 🔴 RED LANE so the team pitches, discusses, and approves before merging.
 *  - Keyed by immutable numeric GitHub User ID (`--author-id`), uses `git diff --no-renames -z`,
 *    and catches nested fuse boxes (`package.json`, `*.config.*`, `tsconfig*.json`, `functions/**`,
 *    symlinks `120000`, submodules `160000`).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const ROOT = process.cwd();

export function extractDoneWhen(body) {
  if (!body) return "";
  const m = String(body).match(/(?:\*\*)?Done when(?:\*\*)?:?\s*([^\n]+)/i);
  return m ? m[1].trim() : "";
}

export const EXPLICIT_LINK_CLAUSE_RE =
  /\b(?:settles?|part\s+of|closes?|fixes?|resolves?)\b\s*:?\s*((?:#\d+(?:\s*(?:,|&|\/|\band\b)\s*)?)+)/gi;

export function extractSettledIssueNumbers(title, body, selfPrNum = 0) {
  const nums = new Set();
  const titleRe = /(?:^|[^A-Za-z0-9_/])#(\d+)\b/g;
  let m;
  while ((m = titleRe.exec(String(title || ""))) !== null) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0 && n !== selfPrNum) nums.add(n);
  }
  const clauseRe = new RegExp(EXPLICIT_LINK_CLAUSE_RE.source, "gi");
  let clause;
  while ((clause = clauseRe.exec(String(body || ""))) !== null) {
    const numRe = /#(\d+)\b/g;
    let nm;
    while ((nm = numRe.exec(clause[1])) !== null) {
      const n = Number(nm[1]);
      if (Number.isInteger(n) && n > 0 && n !== selfPrNum) nums.add(n);
    }
  }
  return [...nums].sort((a, b) => a - b);
}

export function extractIssueNumbers(text, selfPrNum = 0) {
  if (!text) return [];
  return extractSettledIssueNumbers("", text, selfPrNum);
}

export function parseArgs(argv) {
  const args = {
    root: ROOT,
    baseRef: process.env.BASE_REF || "origin/develop",
    policyRef: process.env.POLICY_REF || "origin/develop",
    policyFile: null,
    allowBootstrap: process.env.ALLOW_POLICY_BOOTSTRAP === "true",
    baseBranch: process.env.BASE_BRANCH || "develop",
    headBranch: process.env.HEAD_BRANCH || "",
    authorId: process.env.PR_AUTHOR_ID || "",
    authorLogin: process.env.PR_AUTHOR || "",
    reviewerId: process.env.REVIEWER_ID || "",
    files: null,
    filesNullFile: null,
    linkedIssuesJson: null,
    specialModes: [],
    json: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root" && argv[i + 1]) args.root = path.resolve(argv[++i]);
    else if (a === "--base-ref" && argv[i + 1]) args.baseRef = argv[++i];
    else if (a === "--policy-ref" && argv[i + 1]) args.policyRef = argv[++i];
    else if (a === "--policy-file" && argv[i + 1]) args.policyFile = path.resolve(argv[++i]);
    else if (a === "--allow-bootstrap") args.allowBootstrap = true;
    else if (a === "--base-branch" && argv[i + 1]) args.baseBranch = argv[++i];
    else if (a === "--head-branch" && argv[i + 1]) args.headBranch = argv[++i];
    else if (a === "--author-id" && argv[i + 1]) args.authorId = String(argv[++i]);
    else if (a === "--author" && argv[i + 1]) args.authorLogin = argv[++i];
    else if (a === "--reviewer-id" && argv[i + 1]) args.reviewerId = String(argv[++i]);
    else if (a === "--files" && argv[i + 1]) args.files = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--files-null-file" && argv[i + 1]) args.filesNullFile = path.resolve(argv[++i]);
    else if (a === "--linked-issues-json" && argv[i + 1]) args.linkedIssuesJson = path.resolve(argv[++i]);
    else if (a === "--special-modes" && argv[i + 1]) args.specialModes = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--json") args.json = true;
  }
  return args;
}

export function loadTrustedPolicy({ policyRef, policyFile, allowBootstrap = false, root = ROOT }) {
  if (policyFile) {
    return { policy: JSON.parse(fs.readFileSync(policyFile, "utf8")), source: `explicit policy file (${policyFile})` };
  }
  if (policyRef && policyRef !== "LOCAL") {
    try {
      const raw = execSync(`git show ${policyRef}:scripts/merge-policy.json`, {
        cwd: root,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
      });
      return { policy: JSON.parse(raw), source: `trusted base (${policyRef})` };
    } catch {
      if (!allowBootstrap) {
        return {
          policy: null,
          source: `MISSING trusted policy on ${policyRef} (fail-closed RED_LANE)`,
        };
      }
    }
  }
  const localPath = path.join(root, "scripts/merge-policy.json");
  return { policy: JSON.parse(fs.readFileSync(localPath, "utf8")), source: "local bootstrap file" };
}

function getDiffFilesAndSpecialModes(baseRef, root = ROOT) {
  const filesOut = execSync(`git diff --no-renames -z --name-only ${baseRef}...HEAD`, {
    cwd: root,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  const changedFiles = filesOut.split("\0").filter(Boolean);

  const rawOut = execSync(`git diff --no-renames -z --raw ${baseRef}...HEAD`, {
    cwd: root,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  const tokens = rawOut.split("\0");
  const specialModes = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.startsWith(":")) continue;
    const parts = tok.slice(1).split(/\s+/);
    const oldMode = parts[0];
    const newMode = parts[1];
    const file = tokens[i + 1] || "";
    i++;
    if (["120000", "160000"].includes(oldMode) || ["120000", "160000"].includes(newMode)) {
      specialModes.push(`${file} (${oldMode}->${newMode})`);
    }
  }
  return { changedFiles, specialModes };
}

function matchesPathRule(file, rule) {
  if (rule.endsWith("/")) return file.startsWith(rule);
  return file === rule;
}

function isRedLaneFile(policy, file) {
  if ((policy.redLaneExactPaths || []).includes(file)) return true;
  if ((policy.redLanePrefixes || []).some((p) => file === p || file.startsWith(p))) return true;

  const base = path.posix.basename(file);
  if ((policy.redLaneBasenames || []).includes(base)) return true;
  for (const pattern of policy.redLaneBasenamePatterns || []) {
    if (new RegExp(pattern, "i").test(base)) return true;
  }

  const segments = file.split("/");
  if (segments.length > 1) {
    const dirSegments = segments.slice(0, -1);
    if ((policy.redLaneDirectorySegments || []).some((seg) => dirSegments.includes(seg))) return true;
  }
  return false;
}

function isTeamPitchFile(policy, file) {
  const rules = policy.teamPitchPaths || [
    "DECISIONS.md",
    "docs/decisions/",
    "docs/V1_PLAN.md",
    "docs/MEETING_AGENDA.md",
    "docs/design/",
    "docs/briefs/",
    "content/",
    "apps/web/public/assets/",
  ];
  return rules.some((r) => matchesPathRule(file, r));
}

function isInsideDrawer(drawer, file) {
  if ((drawer.allowedExactPaths || []).includes(file)) return true;
  return (drawer.allowedPrefixes || []).some((p) => matchesPathRule(file, p));
}

export function classifyPR(
  policy,
  {
    baseBranch,
    headBranch,
    authorId,
    authorLogin = "",
    reviewerId = "",
    changedFiles = [],
    specialModes = [],
    linkedIssues = null,
  },
  policySource = "policy"
) {
  if (!policy) {
    return {
      tier: "RED_LANE",
      requiresTeamPitch: false,
      autoMergePolicyEnabled: false,
      autoMergeAllowedNow: false,
      policySource,
      baseBranch,
      headBranch,
      authorId: String(authorId || ""),
      authorLogin,
      changedFileCount: changedFiles.length,
      changedFiles,
      reasons: [`Trusted merge-policy.json unavailable (${policySource}) — fail-closed to human review.`],
    };
  }

  const redReasons = [];
  let requiresTeamPitch = false;

  if ((policy.neverAutoMergeBaseBranches || ["main"]).includes(baseBranch)) {
    redReasons.push(`Targets protected release branch '${baseBranch}' (production releases always require a human).`);
  } else if (!(policy.allowedAutoMergeBaseBranches || ["develop"]).includes(baseBranch)) {
    redReasons.push(`Target branch '${baseBranch}' is not on the auto-merge allowlist.`);
  }

  if (!headBranch || !/^(feature|fix)\//.test(headBranch)) {
    redReasons.push(
      `Source branch '${headBranch || "(empty)"}' is not a short-lived feature/* or fix/* branch (protects develop/main).`
    );
  }

  if (policy.neverSelfMerge && reviewerId && String(authorId) === String(reviewerId)) {
    redReasons.push("PR author matches reviewer/merger account (neverSelfMerge enforced).");
  }

  if (changedFiles.length === 0) {
    redReasons.push("No changed files detected to classify.");
  }

  if (specialModes && specialModes.length > 0) {
    redReasons.push(`Touches symlink or git submodule mode: ${specialModes.join(", ")}`);
  }

  const pitchFiles = changedFiles.filter((f) => isTeamPitchFile(policy, f));
  if (pitchFiles.length > 0) {
    requiresTeamPitch = true;
    redReasons.push(
      `Modifies decisions, design, content, or art files requiring team pitch & teammate approval: ${pitchFiles.slice(0, 10).join(", ")}`
    );
  }

  const redFiles = changedFiles.filter((f) => isRedLaneFile(policy, f));
  const nonPitchRedFiles = redFiles.filter((f) => !pitchFiles.includes(f));
  if (nonPitchRedFiles.length > 0) {
    redReasons.push(
      `Touches high-stakes / shared / fuse-box files: ${nonPitchRedFiles.slice(0, 10).join(", ")}${nonPitchRedFiles.length > 10 ? ` (+${nonPitchRedFiles.length - 10} more)` : ""}`
    );
  }

  // Team Pitch, Human-Judgment & Definition-of-Done GitHub Issue Gate
  const judgmentLabels = new Set((policy.humanJudgmentIssueLabels || []).map((l) => l.toLowerCase()));
  const allowedExecLabels = new Set((policy.allowedGreenLaneIssueTypes || []).map((l) => l.toLowerCase()));
  const doneWhenChecks = [];

  if (policy.requireLinkedIssueForGreenLane) {
    if (!Array.isArray(linkedIssues) || linkedIssues.length === 0) {
      redReasons.push(
        "No linked GitHub issue found in PR description (add 'Part of #N' so pure-code 'type: build' vs team-pitch issue type and 'Done when' criteria can be verified)."
      );
    } else {
      for (const issue of linkedIssues) {
        if (issue.error) {
          redReasons.push(`Could not verify linked issue #${issue.number} (fail-closed): ${issue.error}`);
          continue;
        }
        const doneWhen = (issue.doneWhen ?? extractDoneWhen(issue.body || "")).trim();
        doneWhenChecks.push({ number: issue.number, title: issue.title || "", doneWhen });

        const labels = (issue.labels || []).map((l) => String(l).toLowerCase());
        const matchedJudgment = labels.filter((l) => judgmentLabels.has(l));
        if (matchedJudgment.length > 0) {
          requiresTeamPitch = true;
          redReasons.push(
            `Linked issue #${issue.number} requires human judgment / team pitch (${matchedJudgment.join(", ")}) — present and get teammate approval before merging.`
          );
          continue;
        }
        if (allowedExecLabels.size > 0 && !labels.some((l) => allowedExecLabels.has(l))) {
          requiresTeamPitch = true;
          redReasons.push(
            `Linked issue #${issue.number} has no fast-lane execution type (${[...allowedExecLabels].join(" / ")}) — holding for human review.`
          );
          continue;
        }
        if (policy.requireDoneWhenForGreenLane && !doneWhen) {
          redReasons.push(
            `Linked issue #${issue.number} is missing a 'Done when' Definition of Done sentence (add '**Done when:** ...' on the issue so acceptance criteria can be verified before auto-merge).`
          );
        }
      }
    }
  }

  const idKey = String(authorId || "");
  const drawer = (policy.ownerDrawers || {})[idKey];
  if (!drawer) {
    redReasons.push(
      `Author ID '${idKey || "(missing)"}' (${authorLogin || "unknown"}) is not registered in scripts/merge-policy.json ownerDrawers (fail-closed).`
    );
  } else {
    const outsideDrawer = changedFiles.filter((f) => !redFiles.includes(f) && !isInsideDrawer(drawer, f));
    if (outsideDrawer.length > 0) {
      redReasons.push(
        `Touches files outside ${drawer.ownerName}'s own drawer: ${outsideDrawer.slice(0, 10).join(", ")}${outsideDrawer.length > 10 ? ` (+${outsideDrawer.length - 10} more)` : ""}`
      );
    }
  }

  const tier = redReasons.length === 0 ? "GREEN_LANE" : "RED_LANE";
  const autoMergeAllowedNow = tier === "GREEN_LANE" && !requiresTeamPitch && Boolean(policy.autoMergeGreenLane);

  return {
    tier,
    requiresTeamPitch,
    autoMergePolicyEnabled: Boolean(policy.autoMergeGreenLane),
    autoMergeAllowedNow,
    policySource,
    baseBranch,
    headBranch,
    authorId: idKey,
    authorLogin: authorLogin || (drawer ? drawer.login : ""),
    changedFileCount: changedFiles.length,
    changedFiles,
    doneWhenChecks,
    reasons:
      redReasons.length === 0
        ? [
            `All ${changedFiles.length} file(s) stay strictly inside ${drawer.ownerName}'s own pure-code drawer targeting '${baseBranch}' from '${headBranch}', and linked issue(s) are pure code ('type: build') with no team-pitch/human-judgment labels.`,
          ]
        : redReasons,
  };
}

let isMain = false;
if (process.argv[1]) {
  try {
    isMain = fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]));
  } catch {
    isMain = fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
  }
}
if (isMain) {
  const args = parseArgs(process.argv);
  const { policy, source } = loadTrustedPolicy(args);
  let changedFiles = args.files;
  let specialModes = args.specialModes;
  if (args.filesNullFile) {
    changedFiles = fs.readFileSync(args.filesNullFile, "utf8").split("\0").filter(Boolean);
  } else if (!changedFiles) {
    const diffInfo = getDiffFilesAndSpecialModes(args.baseRef, args.root);
    changedFiles = diffInfo.changedFiles;
    specialModes = [...specialModes, ...diffInfo.specialModes];
  }
  const linkedIssues = args.linkedIssuesJson ? JSON.parse(fs.readFileSync(args.linkedIssuesJson, "utf8")) : null;

  const result = classifyPR(
    policy,
    {
      baseBranch: args.baseBranch,
      headBranch: args.headBranch,
      authorId: args.authorId,
      authorLogin: args.authorLogin,
      reviewerId: args.reviewerId,
      changedFiles,
      specialModes,
      linkedIssues,
    },
    source
  );

  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const badge =
      result.tier === "GREEN_LANE"
        ? "🟢 GREEN LANE (Fast-Lane Eligible)"
        : result.requiresTeamPitch
          ? "🔴 RED LANE — 🎤 TEAM PITCH & HUMAN JUDGMENT REQUIRED"
          : "🔴 RED LANE (Mandatory Human Review)";
    console.log(badge);
    for (const r of result.reasons) console.log(`- ${r}`);
    console.log(`- Policy source: ${result.policySource}`);
    console.log(
      `- Auto-merge toggle (scripts/merge-policy.json): ${result.autoMergePolicyEnabled ? "ON" : "OFF (pending group vote on D-38)"}`
    );
  }
}
