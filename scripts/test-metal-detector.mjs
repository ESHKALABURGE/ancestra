#!/usr/bin/env node
/**
 * 27-Case Adversarial Regression Suite for Project Ancestra's Metal Detector & Risk-Tier Engine
 * Covers all Opus P0/P1 findings PLUS the Pure-Code-Only Team Pitch & Human-Judgment Gate (v3).
 * Run via: node scripts/test-metal-detector.mjs
 */

import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { classifyPR, extractIssueNumbers, extractSettledIssueNumbers } from "./pr-risk-tier.mjs";
import {
  checkBranchFlow,
  checkDecisionFiles,
  checkDecisionsAppendOnly,
  checkJsonFiles,
  checkRepoHygiene,
  checkSecretsAndIsolation,
  checkSingleSourceOfTruth,
} from "./pr-metal-detector.mjs";
import { syncDecisionsIndex } from "./build-decisions-index.mjs";

const policy = JSON.parse(fs.readFileSync(path.resolve("scripts/merge-policy.json"), "utf8"));
const JASPER_ID = "150170894";
const JUSTIN_ID = "290980055";
const KRISTIAN_ID = "121185995";

const BUILD_ISSUE = [{ number: 99, labels: ["type: build", "owner: justin"], doneWhen: "Damage formula returns expected values in Vitest unit tests." }];
const CREATE_ISSUE = [{ number: 79, labels: ["type: create", "owner: jasper"], doneWhen: "Running skill file validates cleanly." }];

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    console.error(`  ❌ ${name}\n     ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("Running Project Ancestra Metal Detector & Risk-Tier Adversarial Suite...");

// --- Risk-Tier Tests ---
test("1. Justin editing his own packages/game-rules/ linked to type: build -> GREEN_LANE (auto-merge ON per #145, kill-switchable)", () => {
  const res = classifyPR(policy, {
    baseBranch: "develop",
    headBranch: "feature/battle-damage",
    authorId: JUSTIN_ID,
    authorLogin: "justincimafranca10",
    changedFiles: ["packages/game-rules/battle.ts", "packages/game-rules/battle.test.ts"],
    linkedIssues: BUILD_ISSUE,
  });
  assert.equal(res.tier, "GREEN_LANE");
  assert.equal(res.requiresTeamPitch, false);
  assert.equal(res.autoMergeAllowedNow, true);

  const disabled = classifyPR(
    { ...policy, autoMergeGreenLane: false },
    {
      baseBranch: "develop",
      headBranch: "feature/battle-damage",
      authorId: JUSTIN_ID,
      authorLogin: "justincimafranca10",
      changedFiles: ["packages/game-rules/battle.ts", "packages/game-rules/battle.test.ts"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(disabled.tier, "GREEN_LANE");
  assert.equal(disabled.autoMergeAllowedNow, false);
});

test("2. Jasper editing his pure-code UI kit linked to type: build -> GREEN_LANE (flips allowedNow when enabled)", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/ui-kit-button",
      authorId: JASPER_ID,
      authorLogin: "AcidTCell",
      changedFiles: ["apps/web/src/ui-kit/Button.tsx", "apps/web/src/ui-kit/Button.test.tsx"],
      linkedIssues: [{ number: 38, labels: ["type: build", "owner: jasper"], doneWhen: "Button renders primary/secondary variants and passes unit tests." }],
    }
  );
  assert.equal(res.tier, "GREEN_LANE");
  assert.equal(res.requiresTeamPitch, false);
  assert.equal(res.autoMergeAllowedNow, true);
});

test("3. neverSelfMerge enforced when reviewerId == authorId -> RED_LANE", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/ui-kit-button",
      authorId: JASPER_ID,
      reviewerId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: [{ number: 38, labels: ["type: build", "owner: jasper"] }],
    }
  );
  assert.equal(res.tier, "RED_LANE");
});

test("4. Release PR (develop -> main) -> ALWAYS RED_LANE even with toggle ON", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "main",
      headBranch: "develop",
      authorId: KRISTIAN_ID,
      changedFiles: ["content/regions/r01.json"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(res.tier, "RED_LANE");
  assert.equal(res.autoMergeAllowedNow, false);
});

test("5. Cross-owner edit (Justin touching Jasper's UI kit) -> RED_LANE", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/capture-cost",
      authorId: JUSTIN_ID,
      changedFiles: ["packages/game-rules/capture.ts", "apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(res.tier, "RED_LANE");
  assert.match(res.reasons.join(" "), /outside Justin's own drawer/);
});

test("6. Shared data contracts & Convex schema/auth -> RED_LANE", () => {
  for (const f of ["packages/contracts/creature.ts", "convex/schema.ts", "convex/auth.config.ts"]) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      {
        baseBranch: "develop",
        headBranch: "feature/core-change",
        authorId: KRISTIAN_ID,
        changedFiles: [f],
        linkedIssues: BUILD_ISSUE,
      }
    );
    assert.equal(res.tier, "RED_LANE", `Expected ${f} to be RED_LANE`);
  }
});

test("7. Core rules, briefs, and CI/policy edits -> RED_LANE", () => {
  for (const files of [
    ["CLAUDE.md", "DECISIONS.md", "docs/briefs/jasper.md"],
    ["scripts/merge-policy.json"],
    [".github/workflows/pr-checks.yml"],
  ]) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      { baseBranch: "develop", headBranch: "feature/rules", authorId: JUSTIN_ID, changedFiles: files, linkedIssues: BUILD_ISSUE }
    );
    assert.equal(res.tier, "RED_LANE");
  }
});

test("8. Unregistered author ID (or spoofed login with wrong ID) -> RED_LANE", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/spoof",
      authorId: "999999999",
      authorLogin: "justincimafranca10",
      changedFiles: ["packages/game-rules/battle.ts"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(res.tier, "RED_LANE");
});

test("9. Opus P0-2: 101-file PR with Red-Lane file at position #101 -> RED_LANE", () => {
  const files = Array.from({ length: 100 }, (_, i) => `convex/handlers/h${String(i).padStart(2, "0")}.ts`);
  files.push("convex/schema.ts");
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    { baseBranch: "develop", headBranch: "feature/regen-handlers", authorId: KRISTIAN_ID, changedFiles: files, linkedIssues: BUILD_ISSUE }
  );
  assert.equal(res.tier, "RED_LANE");
});

test("10. Opus P0-2: Rename from Red Lane into drawer (both paths listed by --no-renames) -> RED_LANE", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/move-auth",
      authorId: KRISTIAN_ID,
      changedFiles: ["convex/auth.config.ts", "convex/legacy/auth.config.ts"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(res.tier, "RED_LANE");
});

test("11. Opus P0-3: Nested fuse boxes inside drawers -> RED_LANE", () => {
  const fuseBoxes = [
    "packages/game-rules/package.json",
    "packages/game-rules/vitest.config.ts",
    "packages/game-rules/tsconfig.json",
    "packages/game-rules/.gitattributes",
    "content/regions/wrangler.toml",
    "content/regions/_headers",
    "content/regions/functions/edge.ts",
    "content/skills/.dev.vars",
  ];
  for (const f of fuseBoxes) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      { baseBranch: "develop", headBranch: "feature/nested", authorId: JUSTIN_ID, changedFiles: [f], linkedIssues: BUILD_ISSUE }
    );
    assert.equal(res.tier, "RED_LANE", `Nested fuse box ${f} MUST be RED_LANE`);
  }
});

test("12. Opus P2: Trailing-slash drawer boundary prevents prefix bleed (ui-kit vs ui-kit-extra)", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/bleed",
      authorId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit-extra/Button.tsx"],
      linkedIssues: [{ number: 38, labels: ["type: build", "owner: jasper"] }],
    }
  );
  assert.equal(res.tier, "RED_LANE");
});

test("13. Symlink/submodule mode in diff -> RED_LANE + null trusted policy fails closed", () => {
  const r1 = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/sym",
      authorId: JUSTIN_ID,
      changedFiles: ["packages/game-rules/link.ts"],
      specialModes: ["packages/game-rules/link.ts (000000->120000)"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(r1.tier, "RED_LANE");

  const r2 = classifyPR(null, {
    baseBranch: "develop",
    headBranch: "feature/ok",
    authorId: JUSTIN_ID,
    changedFiles: ["packages/game-rules/battle.ts"],
    linkedIssues: BUILD_ISSUE,
  });
  assert.equal(r2.tier, "RED_LANE");
});

// --- Metal Detector Adversarial Tests ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ancestra-md-test-"));
try {
  test("14. Direct feature/* -> main branch blocked by Branch Flow check", () => {
    assert.equal(checkBranchFlow({ baseBranch: "main", headBranch: "feature/skip-develop" }).passed, false);
  });

  test("15. Secret tokens, UTF-16 secrets, Convex deploy key, .dev.vars/.npmrc, and env forbidden identities caught (no false positive on re_render)", () => {
    fs.writeFileSync(path.join(tmp, "tok.txt"), "ghp_1234567890abcdefghij1234567890\n");
    fs.writeFileSync(path.join(tmp, "convex.txt"), "prod:happy-otter-123|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\n");
    fs.writeFileSync(path.join(tmp, "utf16.txt"), Buffer.from("GOCSPX-1234567890abcdefghijklmno", "utf16le"));
    fs.writeFileSync(path.join(tmp, ".dev.vars"), "KEY=1\n");
    fs.writeFileSync(path.join(tmp, ".npmrc"), "//registry.npmjs.org/:_authToken=123\n");
    fs.writeFileSync(path.join(tmp, "leak.md"), "Contact forbidden@example-work.invalid\n");
    fs.writeFileSync(path.join(tmp, "clean.ts"), "export function re_render_battle_screen_now() { return true; }\n");

    const bad = checkSecretsAndIsolation(tmp, ["tok.txt", "convex.txt", "utf16.txt", ".dev.vars", ".npmrc", "leak.md"], {
      forbiddenIdentities: ["example-work.invalid"],
      skipCommitHistoryScan: true,
    });
    assert.equal(bad.passed, false);
    assert.ok(bad.errors.length >= 6);

    const clean = checkSecretsAndIsolation(tmp, ["clean.ts"], {
      forbiddenIdentities: ["example-work.invalid"],
      skipCommitHistoryScan: true,
    });
    assert.equal(clean.passed, true);
  });

  test("16. Broken symlink via git mode 120000, submodule 160000, and Bidi Trojan Source caught", () => {
    fs.writeFileSync(path.join(tmp, "bidi.ts"), "const x = '\u202Eadmin';\n");
    const r = checkRepoHygiene(tmp, ["bidi.ts"], [
      { mode: "120000", sha: "000", file: "broken-link.json" },
      { mode: "160000", sha: "000", file: "evil-submodule" },
    ]);
    assert.equal(r.passed, false);
    assert.ok(r.errors.length >= 3);
  });

  test("17. JSONC comments pass in tsconfig.json while strict JSON fails in content/skills/running.json", () => {
    fs.mkdirSync(path.join(tmp, "content/skills"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "tsconfig.json"), '{\n  // Vite generated comment\n  "compilerOptions": { "strict": true, }\n}\n');
    fs.writeFileSync(path.join(tmp, "content/skills/running.json"), '{ /* comments illegal here */ "id": "running" }');
    assert.equal(checkJsonFiles(tmp, ["tsconfig.json"]).passed, true);
    assert.equal(checkJsonFiles(tmp, ["content/skills/running.json"]).passed, false);
  });

  test("18. DECISIONS.md duplicate-row spoofing + stale changed Markdown + broken link caught", () => {
    const baseDec = "| # | Decision | Why |\n|---|---|---|\n| D-01 | Original | Reason |\n";
    fs.writeFileSync(
      path.join(tmp, "DECISIONS.md"),
      "| # | Decision | Why |\n|---|---|---|\n| D-01 | Tampered! | Reason |\n| D-01 | Original | Reason |\n"
    );
    assert.equal(checkDecisionsAppendOnly(tmp, "origin/develop", { overrideBaseContent: baseDec }).passed, false);

    fs.writeFileSync(path.join(tmp, "stale.md"), "We use Supabase and [broken](nope.md).\n");
    const ssot = checkSingleSourceOfTruth(tmp, ["stale.md"], ["stale.md"]);
    assert.equal(ssot.passed, false);
  });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// --- Team Pitch & Human-Judgment Gate Tests (v3) ---
test("19. Team Pitch Gate: editing DECISIONS.md or docs/design/* -> RED_LANE + requiresTeamPitch", () => {
  for (const f of ["DECISIONS.md", "docs/design/economy.md", "docs/design/battle.md"]) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      {
        baseBranch: "develop",
        headBranch: "feature/design-doc",
        authorId: JASPER_ID,
        changedFiles: [f],
        linkedIssues: CREATE_ISSUE,
      }
    );
    assert.equal(res.tier, "RED_LANE", `${f} must be RED_LANE`);
    assert.equal(res.requiresTeamPitch, true, `${f} must require team pitch`);
    assert.equal(res.autoMergeAllowedNow, false);
  }
});

test("20. Team Pitch Gate: pure-code file linked to decide/agree/vote/playtest/create/stuck -> RED_LANE + requiresTeamPitch", () => {
  for (const label of ["type: decide", "type: agree", "type: group vote", "type: playtest", "type: create", "stuck"]) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      {
        baseBranch: "develop",
        headBranch: "feature/skill-call",
        authorId: JASPER_ID,
        changedFiles: ["apps/web/src/ui-kit/Card.tsx"],
        linkedIssues: [{ number: 13, labels: [label, "owner: jasper"] }],
      }
    );
    assert.equal(res.tier, "RED_LANE", `Issue with ${label} must be RED_LANE`);
    assert.equal(res.requiresTeamPitch, true, `Issue with ${label} must require team pitch`);
    assert.equal(res.autoMergeAllowedNow, false);
  }
});

test("21. Team Pitch Gate: missing/unverified linked issue fails closed to RED_LANE; extractIssueNumbers parses cleanly", () => {
  const noIssue = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/unlinked",
      authorId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: [],
    }
  );
  assert.equal(noIssue.tier, "RED_LANE");
  assert.equal(noIssue.autoMergeAllowedNow, false);

  const errIssue = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/broken-ref",
      authorId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: [{ number: 9999, error: "Not Found" }],
    }
  );
  assert.equal(errIssue.tier, "RED_LANE");
  assert.deepEqual(extractIssueNumbers("Part of #12 and #15 (not foo#99)"), [12, 15]);
});

test("22. Pure Code Only Gate: art, content JSON, and economy tuning ALWAYS require team pitch (even if linked to type: build)", () => {
  const nonCodeFiles = [
    "content/economy.json",
    "content/skills/running.json",
    "content/regions/region-01.json",
    "content/encounters/starter.json",
    "apps/web/public/assets/creatures/body-base.png",
  ];
  for (const f of nonCodeFiles) {
    const res = classifyPR(
      { ...policy, autoMergeGreenLane: true },
      {
        baseBranch: "develop",
        headBranch: "feature/art-or-content",
        authorId: JASPER_ID,
        changedFiles: [f],
        linkedIssues: BUILD_ISSUE,
      }
    );
    assert.equal(res.tier, "RED_LANE", `${f} must be RED_LANE`);
    assert.equal(res.requiresTeamPitch, true, `${f} must require team pitch`);
    assert.equal(res.autoMergeAllowedNow, false);
  }
});

test("23. Definition of Done Gate: type: build issue missing 'Done when' fails closed to RED_LANE; present 'Done when' passes", () => {
  const missingDw = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/no-dod",
      authorId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: [{ number: 38, labels: ["type: build", "owner: jasper"], doneWhen: "" }],
    }
  );
  assert.equal(missingDw.tier, "RED_LANE");
  assert.match(missingDw.reasons.join(" "), /Done when/);
  assert.equal(missingDw.autoMergeAllowedNow, false);

  const hasDw = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/with-dod",
      authorId: JASPER_ID,
      changedFiles: ["apps/web/src/ui-kit/Button.tsx"],
      linkedIssues: [{ number: 38, labels: ["type: build", "owner: jasper"], body: "**Done when:** Button component renders cleanly and passes unit tests." }],
    }
  );
  assert.equal(hasDw.tier, "GREEN_LANE");
  assert.equal(hasDw.doneWhenChecks.length, 1);
  assert.match(hasDw.doneWhenChecks[0].doneWhen, /Button component/);
});

test("24. One-File-Per-Decision (docs/decisions/) validation, immutability, and lossless DECISIONS.md index sync", () => {
  const adrTmp = fs.mkdtempSync(path.join(os.tmpdir(), "ancestra-adr-"));
  try {
    fs.mkdirSync(path.join(adrTmp, "docs/decisions"), { recursive: true });
    const baseDecisions =
      "# Decision log\n\n| # | Decision | Why |\n|---|---|---|\n| D-01 | Original rule | Original reason |\n";
    fs.writeFileSync(path.join(adrTmp, "DECISIONS.md"), baseDecisions);
    fs.writeFileSync(
      path.join(adrTmp, "docs/decisions/2026-12-27-sample-rule.md"),
      [
        "---",
        "date: 2026-12-27",
        "owner: Jasper",
        "status: accepted",
        "title: Sample zero-conflict rule",
        "summary: Keeps parallel pull requests conflict-free.",
        "---",
        "",
        "## Decision",
        "Use one file per decision.",
        "",
        "## Why",
        "Eliminates merge conflicts.",
        "",
      ].join("\n")
    );

    const okCheck = checkDecisionFiles(adrTmp, "origin/develop", {
      overrideBaseDecisionFiles: ["docs/decisions/2026-12-27-sample-rule.md"],
    });
    assert.equal(okCheck.passed, true, okCheck.details);

    const syncRes = syncDecisionsIndex(adrTmp);
    assert.equal(syncRes.passed, true, syncRes.errors.join("; "));
    assert.equal(syncRes.changed, true);
    const updatedMd = fs.readFileSync(path.join(adrTmp, "DECISIONS.md"), "utf8");
    assert.match(updatedMd, /\| D-01 \| Original rule \| Original reason \|/);
    assert.match(updatedMd, /2026-12-27-sample-rule\.md/);
    assert.equal(
      checkDecisionsAppendOnly(adrTmp, "origin/develop", { overrideBaseContent: baseDecisions }).passed,
      true
    );

    // Deleting a historical ADR file must fail
    const delCheck = checkDecisionFiles(adrTmp, "origin/develop", {
      overrideBaseDecisionFiles: [
        "docs/decisions/2026-12-27-sample-rule.md",
        "docs/decisions/2026-12-26-deleted-history.md",
      ],
    });
    assert.equal(delCheck.passed, false);

    // Bad filename or missing ## Why must fail
    fs.writeFileSync(path.join(adrTmp, "docs/decisions/bad-name.md"), "no frontmatter\n");
    const badCheck = checkDecisionFiles(adrTmp, "origin/develop", { overrideBaseDecisionFiles: [] });
    assert.equal(badCheck.passed, false);
  } finally {
    fs.rmSync(adrTmp, { recursive: true, force: true });
  }
});

test("25. Team Pitch Gate: new file in docs/decisions/ -> RED_LANE + requiresTeamPitch", () => {
  const res = classifyPR(
    { ...policy, autoMergeGreenLane: true },
    {
      baseBranch: "develop",
      headBranch: "feature/new-adr",
      authorId: JASPER_ID,
      changedFiles: ["docs/decisions/2026-12-27-sample-rule.md"],
      linkedIssues: BUILD_ISSUE,
    }
  );
  assert.equal(res.tier, "RED_LANE");
  assert.equal(res.requiresTeamPitch, true);
  assert.equal(res.autoMergeAllowedNow, false);
});

test("26. Explicit settled-issue link parser matches Settles/Part of/Closes/Fixes/Resolves + title #N and ignores casual mentions", () => {
  assert.deepEqual(
    extractSettledIssueNumbers(
      "Decide how battles play out (#53)",
      "Settles #53.\n\nThe first-day card (#52) relies on this; unlocks #54 and mentions #64.",
      212
    ),
    [53]
  );
  assert.deepEqual(
    extractSettledIssueNumbers(
      "Decide creature classes",
      "Part of #17.\n\nRelated to #26 and #20; replaces placeholder in #182.",
      182
    ),
    [17]
  );
  assert.deepEqual(
    extractSettledIssueNumbers(
      "Lock energy & level curve",
      "Part of #12 and #15. Unlocks #36.",
      147
    ),
    [12, 15]
  );
  assert.deepEqual(
    extractSettledIssueNumbers("Fix PR #212 cleanup", "Unlocks #54; see #99.", 212),
    []
  );
  // Parity check: GitHub Actions workflow uses the exact same explicit link clause regex
  const workflowText = fs.readFileSync(path.resolve(".github/workflows/pr-checks.yml"), "utf8");
  assert.match(workflowText, /settles\?\|part\\s\+of\|closes\?\|fixes\?\|resolves\?/);
});

test("27. Stale-branch decision files check: newer file on develop does not false-fail, real deletion still blocked", () => {
  const staleTmp = fs.mkdtempSync(path.join(os.tmpdir(), "ancestra-stale-adr-"));
  const git = (cmd) => execSync(`git ${cmd}`, { cwd: staleTmp, stdio: "pipe" });
  try {
    git("init -b develop");
    git('config user.email "test@example.com"');
    git('config user.name "Test"');
    fs.mkdirSync(path.join(staleTmp, "docs/decisions"), { recursive: true });
    fs.writeFileSync(
      path.join(staleTmp, "docs/decisions/2026-12-26-initial.md"),
      "---\ndate: 2026-12-26\nowner: Jasper\nstatus: accepted\ntitle: Initial\nsummary: Initial rule.\n---\n\n## Decision\nKeep.\n\n## Why\nNeeded.\n"
    );
    git("add .");
    git('commit -m "base"');
    git("checkout -b feature/stale-code");
    fs.writeFileSync(path.join(staleTmp, "code.ts"), "export const x = 1;\n");
    git("add code.ts");
    git('commit -m "feature work"');

    // Meanwhile develop adds a newer decision file after the feature branched.
    git("checkout develop");
    fs.writeFileSync(
      path.join(staleTmp, "docs/decisions/2026-12-27-newer.md"),
      "---\ndate: 2026-12-27\nowner: Justin\nstatus: accepted\ntitle: Newer\nsummary: Added later.\n---\n\n## Decision\nNewer.\n\n## Why\nLater.\n"
    );
    git("add .");
    git('commit -m "develop moved ahead"');
    git("checkout feature/stale-code");

    const okRes = checkDecisionFiles(staleTmp, "develop");
    assert.equal(okRes.passed, true, `Stale branch should not false-fail: ${okRes.details}`);

    // Now genuinely delete the historical file that existed at merge-base -> MUST FAIL.
    fs.unlinkSync(path.join(staleTmp, "docs/decisions/2026-12-26-initial.md"));
    const delRes = checkDecisionFiles(staleTmp, "develop");
    assert.equal(delRes.passed, false, "Real historical deletion MUST still fail!");
  } finally {
    fs.rmSync(staleTmp, { recursive: true, force: true });
  }
});

if (process.exitCode) {
  console.error(`\n❌ Self-test suite failed (${passed}/${total} passed).`);
  process.exit(1);
}
console.log(`\n✅ All ${passed}/${total} adversarial tests passed!`);
