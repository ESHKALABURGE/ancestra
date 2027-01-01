import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { api } from "../../../../convex/_generated/api";
import { buildCreatureLayers, SKILL_VISUAL_LOOKUP } from "../ui-kit";
import { BattleScreen, parseEventCastBeats, type FightView } from "./BattleScreen";
import {
  resolveBattleCreatureParts,
  resolveCollectionCreatureParts,
  resolveDefaultClassParts,
  resolveSkillVfxMeta,
} from "./battleScreenStyles";
import { CollectionView } from "./CollectionScreen";
import { firstShown } from "./collectionView";
import type { Starter } from "./CreatePlayerScreen";
import { cardOf } from "./skillCardOf";
import { SkillPage } from "./SkillPage";
import { PvpMatch, parsePvpCastBeats } from "./PvpMatch";
import { partsForDraftCreature, partsForMatchCreature, resolveSkillElement } from "./pvpLooks";
import { resolveStarterParts, resolveStarterSkillCards, SkillWords, StarterScreen } from "./StarterScreen";

vi.mock("convex/react", () => ({ useQuery: vi.fn(), useMutation: vi.fn() }));

type CollectionCreature = NonNullable<FunctionReturnType<typeof api.creatures.list>>[number];
type MatchView = NonNullable<FunctionReturnType<typeof api.matches.view>>;

beforeEach(() => {
  vi.mocked(useQuery).mockReset();
  vi.mocked(useMutation).mockReturnValue(vi.fn() as unknown as ReturnType<typeof useMutation>);
});

describe("Season 1 Seed readiness across screens & battleScreenStyles (#522)", () => {
  test("battleScreenStyles.ts contains ZERO hardcoded practice skill names (including the 5 flagged names)", () => {
    const filePath = resolve(process.cwd(), "apps/web/src/screens/battleScreenStyles.ts");
    const source = readFileSync(filePath, "utf8");

    const flaggedFive = ["dew-trail", "pebble-knuckles", "ember-lash", "seed-husk", "breath-plume"];
    for (const id of flaggedFive) {
      expect(source, `Expected flagged skill ID '${id}' to be removed from battleScreenStyles.ts`).not.toContain(id);
    }

    // Verify ZERO of the 96 practice skill IDs are hardcoded anywhere in battleScreenStyles.ts.
    const allPracticeIds = Object.keys(SKILL_VISUAL_LOOKUP);
    expect(allPracticeIds).toHaveLength(96);
    for (const id of allPracticeIds) {
      expect(source, `Unexpected practice skill ID '${id}' hardcoded in battleScreenStyles.ts`).not.toContain(id);
    }

    // Wanderyn still gets a clean 4-part multi-element default rig derived by slot + class.
    const wanderynParts = resolveDefaultClassParts("wanderyn");
    expect(wanderynParts).toHaveLength(4);
    expect(wanderynParts.map((p) => p.part)).toEqual(["crown", "arms", "mantle", "tail"]);
    expect(wanderynParts.map((p) => p.classId)).toEqual(["zephyrn", "gravorn", "briaroth", "thalune"]);
  });

  test("BattleScreen and battleScreenStyles strictly honor Season 1 server skill metadata and rare art URLs", () => {
    const seasonVfx = resolveSkillVfxMeta("s1-abyssal-ring", "gravorn", {
      classId: "noctharn",
      rarity: "rare",
    });
    expect(seasonVfx).toEqual({ rootClassId: "noctharn", rare: true });

    // Even when a skillId matches a practice rare skill, server rarity="common" strictly wins.
    const demotedVfx = resolveSkillVfxMeta("sunfire-halo", "emberoth", {
      classId: "thalune",
      rarity: "common",
    });
    expect(demotedVfx).toEqual({ rootClassId: "thalune", rare: false });

    // Classless Season 1 ultra skills (classId="ultra" or rootClassId="ultra") resolve rare + ultra cleanly.
    const ultraByClass = resolveSkillVfxMeta("s1-ultra-crown", "thalune", {
      classId: "ultra",
      rarity: "rare",
    });
    expect(ultraByClass).toEqual({ rootClassId: "thalune", rare: true, ultra: true });

    const ultraByRoot = resolveSkillVfxMeta("s1-ultra-tail", "wanderyn", {
      rootClassId: "ultra",
    });
    expect(ultraByRoot).toEqual({ rootClassId: "gravorn", rare: true, ultra: true });

    // BattleScreen and PvpMatch event parsers thread ultra: true into CastBeat / PvpCastBeat for classId="ultra".
    const ultraCard = {
      skillId: "s1-ultra-arms",
      name: "Mythic Arms",
      part: "arms" as const,
      ex: false,
      target: "allEnemies" as const,
      effects: [{ effect: "sweep" as const, strength: 45 }],
      cost: 3,
      classId: "ultra",
      rarity: "rare",
    };
    const pveBeats = parseEventCastBeats(
      [{ type: "skillUsed", byId: "p1", skillId: "s1-ultra-arms", ex: false, targetId: "w1" } as never],
      [{ id: "p1", side: "player", classId: "emberoth", skills: [ultraCard] } as never],
      { creature: (id: string) => id, skill: () => "Mythic Arms" },
      () => 1,
    );
    expect(pveBeats[0]).toMatchObject({ skillId: "s1-ultra-arms", partSlot: "arms", rare: true, ultra: true });

    const pvpBeats = parsePvpCastBeats(
      [{ type: "skillUsed", byId: "a1", skillId: "s1-ultra-arms", ex: false, targetId: "b1" } as never],
      [{ id: "a1", side: "A", classId: "thalune", skills: [ultraCard] } as never],
      "A",
      () => 1,
    );
    expect(pvpBeats[0]).toMatchObject({ skillId: "s1-ultra-arms", partSlot: "arms", rare: true, ultra: true });

    // Non-ultra PvP casts preserve the exact rare boolean from resolveSkillCardVisual without setting ultra.
    const pvpCommonCard = {
      skillId: "s1-common-crown",
      name: "Common Crest",
      part: "crown" as const,
      ex: false,
      target: "oneEnemy" as const,
      effects: [{ effect: "strike" as const, strength: 20 }],
      cost: 1,
      classId: "emberoth",
      rarity: "common",
    };
    const pvpRareCard = { ...pvpCommonCard, skillId: "s1-rare-crown", name: "Rare Crest", rarity: "rare" };
    const pvpNonUltraBeats = parsePvpCastBeats(
      [
        { type: "skillUsed", byId: "a1", skillId: "s1-common-crown", ex: false, targetId: "b1" } as never,
        { type: "skillUsed", byId: "a1", skillId: "s1-rare-crown", ex: false, targetId: "b1" } as never,
      ],
      [{ id: "a1", side: "A", classId: "thalune", skills: [pvpCommonCard, pvpRareCard] } as never],
      "A",
      () => 1,
    );
    expect(pvpNonUltraBeats[0]).toMatchObject({ skillId: "s1-common-crown", rare: false });
    expect(pvpNonUltraBeats[0]?.ultra).toBeUndefined();
    expect(pvpNonUltraBeats[1]).toMatchObject({ skillId: "s1-rare-crown", rare: true });
    expect(pvpNonUltraBeats[1]?.ultra).toBeUndefined();

    const serverBattleParts = resolveBattleCreatureParts("gravorn", [
      {
        skillId: "s1-rare-crown",
        part: "crown",
        classId: "emberoth",
        rarePartArtUrl: "https://cdn.ancestra.test/s1/rare-crown-part.png",
        ex: true,
      },
      {
        skillId: "s1-common-arms",
        part: "arms",
        classId: "thalune",
        artAssetKey: "stream-darts",
      },
    ]);
    expect(serverBattleParts[0]).toMatchObject({
      skillId: "s1-rare-crown",
      classId: "emberoth",
      part: "crown",
      artUrl: "https://cdn.ancestra.test/s1/rare-crown-part.png",
      ex: true,
    });
    expect(serverBattleParts[1]).toMatchObject({
      skillId: "s1-common-arms",
      classId: "thalune",
      part: "arms",
      artAssetKey: "stream-darts",
    });

    const seasonSkill = {
      skillId: "s1-sealed-flare",
      name: "Sealed Flare",
      part: "crown" as const,
      ex: false,
      target: "oneEnemy" as const,
      effects: [{ effect: "strike" as const, strength: 34 }],
      cost: 2,
      classId: "noctharn",
      rarity: "rare",
      originStory: "Lit only once beneath the caldera.",
      rareArtUrl: "https://cdn.ancestra.test/s1/sealed-flare-card.png",
      rarePartArtUrl: "https://cdn.ancestra.test/s1/sealed-flare-part.png",
    };

    const view = {
      status: "going",
      encounterId: "enc-s1" as FightView["encounterId"],
      kind: "wild",
      creatures: [
        {
          id: "p1",
          side: "player",
          classId: "emberoth",
          className: "Emberoth",
          health: 120,
          fullHealth: 120,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [seasonSkill],
        },
        {
          id: "w1",
          side: "wild",
          classId: "thalune",
          className: "Thalune",
          health: 100,
          fullHealth: 100,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [seasonSkill],
        },
      ],
      turn: {
        creatureId: "p1",
        rest: { gives: 2 },
        moves: [{ ...seasonSkill, targets: ["w1"] }],
      },
      upcomingTurns: ["p1", "w1"],
      upcomingRounds: [1, 1],
      round: 1,
      suddenDeath: { startsAfterRound: 10, share: 0 },
      tieBreakOrder: ["p1", "w1"],
      eventsFrom: 0,
      events: [],
      eventCount: 0,
      result: null,
      endedBy: null,
      exAwards: [],
      runAway: { offered: true, energy: 2 },
    } as unknown as FightView;

    const html = renderToStaticMarkup(<BattleScreen view={view} onLeave={() => {}} initialInspectedId="w1" />);
    expect(html).toContain("Sealed Flare");
    expect(html).toContain("anc-skill-card--noctharn");
    expect(html).toContain("anc-skill-card--rare");
    expect(html).toContain('data-rarity="rare"');
    expect(html).toContain('src="https://cdn.ancestra.test/s1/sealed-flare-card.png"');
    expect(html).toContain('src="https://cdn.ancestra.test/s1/sealed-flare-part.png"');
    // Active fights render mode="battle" cards and never show origin stories (#501, #538).
    expect(html).not.toContain("Lit only once beneath the caldera.");
    expect(html).not.toContain("\u2014");

    // Rendering an active ultra CastBeat threads ultra: true through FightStage into SkillVfx.
    const ultraBattleHtml = renderToStaticMarkup(
      <BattleScreen view={view} onLeave={() => {}} initialActiveFx={pveBeats[0]!} />,
    );
    expect(ultraBattleHtml).toContain('data-vfx-recipe="ultra:arms"');
    expect(ultraBattleHtml).toContain('data-vfx-ultra="true"');
    expect(ultraBattleHtml).toContain("anc-vfx--ultra");
  });

  test("CollectionScreen strictly prefers Season 1 server skill metadata and rare art URLs", () => {
    const creature = {
      id: "c-s1" as CollectionCreature["id"],
      name: "Nova",
      origin: "captured",
      readable: true,
      classId: "briaroth",
      className: "Briaroth",
      matchingParts: 4,
      purity: 0.8,
      stats: { health: 125, attack: 20, defense: 18, speed: 22, luck: 0.12 },
      teamHealingShare: 0,
      locked: null,
      teamPosition: 1,
      parts: [
        {
          part: "crown",
          skillId: "s1-starlit-bough",
          ex: false,
          exPoints: 4,
          exPointsNeeded: 20,
          skill: {
            name: "Starlit Bough",
            effects: [{ effect: "heal", strength: 22 }],
            description: "Restores health with ancient sap.",
            classId: "thalune",
            rarity: "rare",
            originStory: "Blooms only under winter tides.",
            rareArtUrl: "https://cdn.ancestra.test/s1/starlit-bough-card.png",
            rarePartArtUrl: "https://cdn.ancestra.test/s1/starlit-bough-part.png",
          },
        },
      ],
    } as unknown as CollectionCreature;

    const collection = renderToStaticMarkup(
      <CollectionView creatures={[creature]} shown={{ ...firstShown([creature]), classId: "thalune" }} onShown={vi.fn()} onDetails={vi.fn()} onFamily={vi.fn()} onCard={vi.fn()} />,
    );
    expect(collection).toContain('aria-label="Starlit Bough, rare"');
    expect(collection).toContain('src="https://cdn.ancestra.test/s1/starlit-bough-card.png"');
    expect(collection).toContain('src="https://cdn.ancestra.test/s1/starlit-bough-part.png"');

    const card = cardOf(creature, creature.parts[0]!);
    expect(card).toMatchObject({ classId: "thalune", rare: true });
    const html = renderToStaticMarkup(<SkillPage cards={[card]} open={0} onOpen={vi.fn()} onClose={vi.fn()} />);
    expect(html).toContain("Starlit Bough");
    expect(html).toContain('src="https://cdn.ancestra.test/s1/starlit-bough-card.png"');
    expect(html).toContain("Blooms only under winter tides.");
    expect(html + collection).not.toContain("\u2014");
  });

  test("StarterScreen resolves Season 1 generated starters without practice skill-name matching", () => {
    const seasonStarter = {
      className: "Zephyrn",
      skills: [
        {
          part: "crown",
          skillId: "s1-zephyrn-halo",
          name: "Cloud Sovereign",
          description: "Summons a sweeping gale.",
          classId: "zephyrn",
          rarity: "rare",
          originStory: "Woven above the highest ridge.",
          rareArtUrl: "https://cdn.ancestra.test/s1/cloud-sovereign-card.png",
          rarePartArtUrl: "https://cdn.ancestra.test/s1/cloud-sovereign-part.png",
        },
        {
          part: "arms",
          skillId: "s1-zephyrn-arms",
          name: "Gale Talons",
          description: "Strikes twice swiftly.",
          classId: "zephyrn",
          rarity: "uncommon",
          artAssetKey: "gust-slicers",
        },
        {
          part: "mantle",
          skillId: "s1-zephyrn-mantle",
          name: "Draft Cloak",
          description: "Deflects incoming gusts.",
          classId: "zephyrn",
          rarity: "common",
          artAssetKey: "breeze-scarf",
        },
        {
          part: "tail",
          skillId: "s1-zephyrn-tail",
          name: "Jet Stream",
          description: "Boosts team speed.",
          classId: "zephyrn",
          rarity: "common",
          artAssetKey: "breath-ribbon",
        },
      ],
    } as unknown as Starter;

    const parts = resolveStarterParts(seasonStarter);
    expect(parts[0]).toMatchObject({
      skillId: "s1-zephyrn-halo",
      classId: "zephyrn",
      part: "crown",
      artUrl: "https://cdn.ancestra.test/s1/cloud-sovereign-part.png",
    });
    expect(parts[1]).toMatchObject({
      skillId: "s1-zephyrn-arms",
      classId: "zephyrn",
      part: "arms",
      artAssetKey: "gust-slicers",
    });

    const cards = resolveStarterSkillCards(seasonStarter);
    expect(cards[0]).toMatchObject({
      name: "Cloud Sovereign",
      rare: true,
      rarity: "rare",
      artUrl: "https://cdn.ancestra.test/s1/cloud-sovereign-card.png",
      originStory: "Woven above the highest ridge.",
    });
    expect(cards[1]).toMatchObject({
      name: "Gale Talons",
      rare: false,
      rarity: "uncommon",
      artUrl: "/assets/skill-cards/zephyrn/gust-slicers.png",
    });

    const html = renderToStaticMarkup(<StarterScreen starter={seasonStarter} onContinue={() => {}} />);
    expect(html).toContain("Cloud Sovereign");
    expect(html).toContain('src="https://cdn.ancestra.test/s1/cloud-sovereign-card.png"');
    expect(html).toContain('src="https://cdn.ancestra.test/s1/cloud-sovereign-part.png"');
    expect(html).toContain('src="/assets/skill-cards/zephyrn/gust-slicers.png"');
    expect(html).not.toContain("\u2014");
    // The story is read after a press on the card.
    expect(renderToStaticMarkup(<SkillWords card={cards[0]} />)).toContain("Woven above the highest ridge.");
  });

  test("PvpMatch and pvpLooks strictly honor Season 1 server skill metadata over static lookup", () => {
    expect(resolveSkillElement("s1-custom-surge", "gravorn", { classId: "thalune" })).toBe("thalune");

    const draftParts = partsForDraftCreature({
      classId: "gravorn",
      parts: [
        {
          part: "crown",
          skillId: "s1-pvp-rare",
          ex: true,
          classId: "emberoth",
          rarePartArtUrl: "https://cdn.ancestra.test/s1/pvp-rare-part.png",
        },
      ],
    });
    expect(draftParts[0]).toMatchObject({
      classId: "emberoth",
      artUrl: "https://cdn.ancestra.test/s1/pvp-rare-part.png",
      ex: true,
    });

    const seasonPvpSkill = {
      skillId: "s1-pvp-nova",
      name: "Colosseum Nova",
      part: "arms" as const,
      ex: false,
      target: "oneEnemy" as const,
      effects: [{ effect: "strike" as const, strength: 30 }],
      cost: 2,
      classId: "briaroth",
      rarity: "rare",
      originStory: "A rare Season 1 Colosseum technique.",
      rareArtUrl: "https://cdn.ancestra.test/s1/pvp-nova-card.png",
      rarePartArtUrl: "https://cdn.ancestra.test/s1/pvp-nova-part.png",
    };

    const matchParts = partsForMatchCreature({
      classId: "gravorn",
      skills: [seasonPvpSkill],
    });
    expect(matchParts.find((p) => p.part === "arms")).toMatchObject({
      classId: "briaroth",
      artUrl: "https://cdn.ancestra.test/s1/pvp-nova-part.png",
    });

    const now = Date.now();
    const matchView = {
      status: "going",
      id: "m-s1",
      size: 1,
      wager: 20,
      youAre: "A",
      opponent: { id: "opp-1", displayName: "Justin" },
      turnSeconds: 30,
      timedOutTurnsToForfeit: 3,
      timedOutTurnsInARow: { A: 0, B: 0 },
      creatures: [
        {
          id: "a1",
          side: "A",
          classId: "gravorn",
          className: "Gravorn",
          health: 120,
          fullHealth: 120,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [seasonPvpSkill],
        },
        {
          id: "b1",
          side: "B",
          classId: "emberoth",
          className: "Emberoth",
          health: 110,
          fullHealth: 110,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [seasonPvpSkill],
        },
      ],
      turn: {
        creatureId: "a1",
        yours: true,
        endsAt: now + 25_000,
        rest: { gives: 2 },
        moves: [{ ...seasonPvpSkill, targets: ["b1"] }],
      },
      upcomingTurns: ["a1", "b1"],
      upcomingRounds: [1, 1],
      round: 1,
      suddenDeath: { startsAfterRound: 10, share: 0 },
      tieBreakOrder: ["a1", "b1"],
      eventsFrom: 0,
      events: [],
      eventCount: 0,
      result: null,
    } as unknown as MatchView;

    const html = renderToStaticMarkup(<PvpMatch view={matchView} now={now} initialInspectedId="b1" />);
    expect(html).toContain("Colosseum Nova");
    expect(html).toContain("anc-skill-card--briaroth");
    expect(html).toContain("anc-skill-card--rare");
    expect(html).toContain('src="https://cdn.ancestra.test/s1/pvp-nova-card.png"');
    expect(html).toContain('src="https://cdn.ancestra.test/s1/pvp-nova-part.png"');
    // Active PvP fights render mode="battle" cards and never show origin stories (#501, #538).
    expect(html).not.toContain("A rare Season 1 Colosseum technique.");
    expect(html).not.toContain("\u2014");
  });

  test("wild and PvP creatures draw server-supplied body-part looks for undiscovered '?' rare skills while masking cards strictly as '?' (D-75, battle.md §5.2, PR #512)", () => {
    const hiddenRareCrownPartUrl = "https://cdn.ancestra.test/s1/private-part-crown-9f1a.png";
    const hiddenRareTailPartUrl = "https://cdn.ancestra.test/s1/private-part-tail-4b2e.png";
    const hiddenRareCardUrl = "https://cdn.ancestra.test/s1/private-card-must-not-leak.png";

    // Case 1: Wild creature carries both a canonical `hidden: true` rare slot with `partArtUrl`
    // AND a `discovered: false` slot carrying sensitive fields that MUST stay masked as "?".
    const wildBattleView = {
      status: "going",
      encounterId: "enc-s1-hidden-look" as FightView["encounterId"],
      kind: "wild",
      creatures: [
        {
          id: "p1",
          side: "player",
          classId: "emberoth",
          className: "Emberoth",
          health: 120,
          fullHealth: 120,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [],
        },
        {
          id: "w1",
          side: "wild",
          classId: "thalune",
          className: "Thalune",
          health: 100,
          fullHealth: 100,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [
            {
              hidden: true,
              key: "hidden:w1:crown",
              part: "crown",
              classId: "emberoth",
              partArtUrl: hiddenRareCrownPartUrl,
            },
            {
              skillId: "s1-secret-tail-id",
              name: "Forbidden Abyss Lash",
              description: "Secret damage text that must never leak.",
              originStory: "Secret origin story that must never leak.",
              discovered: false,
              part: "tail",
              ex: false,
              target: "oneEnemy",
              effects: [{ effect: "strike", strength: 55 }],
              cost: 2,
              classId: "noctharn",
              rareArtUrl: hiddenRareCardUrl,
              rarePartArtUrl: hiddenRareTailPartUrl,
            },
          ],
        },
      ],
      turn: null,
      upcomingTurns: ["p1", "w1"],
      upcomingRounds: [1, 1],
      round: 1,
      suddenDeath: { startsAfterRound: 10, share: 0 },
      tieBreakOrder: ["p1", "w1"],
      eventsFrom: 0,
      events: [],
      eventCount: 0,
      result: null,
      endedBy: null,
      exAwards: [],
      runAway: { offered: true, energy: 2 },
    } as unknown as FightView;

    const battleHtml = renderToStaticMarkup(
      <BattleScreen view={wildBattleView} onLeave={() => {}} initialInspectedId="w1" />,
    );

    // (1) Wild creature sprite renders BOTH exact server-supplied body-part URLs on the body!
    expect(battleHtml).toContain(`src="${hiddenRareCrownPartUrl}"`);
    expect(battleHtml).toContain(`src="${hiddenRareTailPartUrl}"`);
    // Layer ids remain opaque and never leak secret skillIds.
    expect(battleHtml).not.toContain("s1-secret-tail-id");

    // (2) Battle inspector, mystery cards, pips, and accessible summary remain strictly "?" with zero leaks.
    expect(battleHtml.match(/data-mystery="true"/g)).toHaveLength(2);
    expect(battleHtml).toContain(">?<");
    expect(battleHtml).toContain("Crown: ?");
    expect(battleHtml).toContain("Tail: ?");
    expect(battleHtml).not.toContain("Forbidden Abyss Lash");
    expect(battleHtml).not.toContain("Secret damage text");
    expect(battleHtml).not.toContain("Secret origin story");
    expect(battleHtml).not.toContain(hiddenRareCardUrl);
    expect(battleHtml).not.toContain("\u2014");

    // Case 2: PvP opponent with `known: false` and `name: "?"` slots ALSO renders exact server partArtUrl
    // on the opponent sprite while keeping inspector cards strictly "?" with zero leaks.
    const now = Date.now();
    const pvpHiddenView = {
      status: "going",
      id: "m-s1-hidden-look",
      size: 1,
      wager: 10,
      youAre: "A",
      opponent: { id: "opp-2", displayName: "Jason" },
      turnSeconds: 30,
      timedOutTurnsToForfeit: 3,
      timedOutTurnsInARow: { A: 0, B: 0 },
      creatures: [
        {
          id: "a1",
          side: "A",
          classId: "gravorn",
          className: "Gravorn",
          health: 120,
          fullHealth: 120,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          skills: [],
        },
        {
          id: "b1",
          side: "B",
          classId: "briaroth",
          className: "Briaroth",
          health: 115,
          fullHealth: 115,
          mana: 5,
          fullMana: 10,
          defeated: false,
          effects: [],
          partLooks: [{ part: "crown", classId: "emberoth", partArtUrl: hiddenRareCrownPartUrl }],
          skills: [
            {
              hidden: true,
              key: "hidden:b1:crown",
              part: "crown",
            },
            {
              skillId: "s1-pvp-secret-arms",
              name: "?",
              description: "Hidden PvP effect must not leak.",
              originStory: "Hidden PvP story must not leak.",
              known: false,
              part: "arms",
              ex: false,
              target: "oneEnemy",
              effects: [{ effect: "strike", strength: 42 }],
              cost: 2,
              classId: "zephyrn",
              partArtUrl: hiddenRareTailPartUrl,
              rareArtUrl: hiddenRareCardUrl,
            },
          ],
        },
      ],
      turn: null,
      upcomingTurns: ["a1", "b1"],
      upcomingRounds: [1, 1],
      round: 1,
      suddenDeath: { startsAfterRound: 10, share: 0 },
      tieBreakOrder: ["a1", "b1"],
      eventsFrom: 0,
      events: [],
      eventCount: 0,
      result: null,
    } as unknown as MatchView;

    const pvpHtml = renderToStaticMarkup(<PvpMatch view={pvpHiddenView} now={now} initialInspectedId="b1" />);
    expect(pvpHtml).toContain(`src="${hiddenRareCrownPartUrl}"`);
    expect(pvpHtml).toContain(`src="${hiddenRareTailPartUrl}"`);
    expect(pvpHtml.match(/data-mystery="true"/g)).toHaveLength(2);
    expect(pvpHtml).toContain("Crown: ?");
    expect(pvpHtml).toContain("Arms: ?");
    expect(pvpHtml).not.toContain("s1-pvp-secret-arms");
    expect(pvpHtml).not.toContain("Hidden PvP effect");
    expect(pvpHtml).not.toContain("Hidden PvP story");
    expect(pvpHtml).not.toContain(hiddenRareCardUrl);
    expect(pvpHtml).not.toContain("\u2014");
  });

  test("battle, PvP, collection and starter builders draw server-sent left/right rare arms as two hands on separate sockets (#536, #523)", () => {
    const LEFT = "https://cdn.ancestra.test/s1/rare-hands-left.png";
    const RIGHT = "https://cdn.ancestra.test/s1/rare-hands-right.png";
    const SINGLE = "https://cdn.ancestra.test/s1/rare-hands-single.png";
    const isArmLayer = (id: string) =>
      id.startsWith("armLeft-") || id.startsWith("armRight-") || id.startsWith("arms-");
    const armsSrcs = (classId: string, parts: Parameters<typeof buildCreatureLayers>[1]) =>
      buildCreatureLayers(classId, parts)
        .filter((l) => isArmLayer(l.id))
        .map((l) => l.src);
    const sidedArms = {
      part: "arms" as const,
      skillId: "s1-rare-hands",
      ex: false,
      classId: "noctharn",
      rarePartArtUrlLeft: LEFT,
      rarePartArtUrlRight: RIGHT,
    };

    expect(armsSrcs("noctharn", resolveBattleCreatureParts("noctharn", [sidedArms]))).toEqual([LEFT, RIGHT]);
    expect(armsSrcs("noctharn", resolveCollectionCreatureParts("noctharn", [sidedArms]))).toEqual([LEFT, RIGHT]);
    expect(
      armsSrcs("noctharn", partsForMatchCreature({ classId: "noctharn", skills: [sidedArms] })),
    ).toEqual([LEFT, RIGHT]);
    expect(
      armsSrcs("noctharn", partsForDraftCreature({ classId: "noctharn", parts: [sidedArms] })),
    ).toEqual([LEFT, RIGHT]);
    expect(
      armsSrcs(
        "noctharn",
        resolveStarterParts({
          className: "Noctharn",
          skills: [{ ...sidedArms, name: "Night Hands", description: "Strikes twice." }],
        } as unknown as Starter),
      ),
    ).toEqual([LEFT, RIGHT]);

    // Server look sent separately for a "?" wild arms slot: both hands mount on separate armLeft / armRight sockets and the hidden skill id never leaks.
    const hiddenParts = resolveBattleCreatureParts(
      "noctharn",
      [{ hidden: true, part: "arms" }],
      [{ part: "arms", partArtUrlLeft: LEFT, partArtUrlRight: RIGHT }],
    );
    const hiddenLayers = buildCreatureLayers("noctharn", hiddenParts).filter((l) => isArmLayer(l.id));
    expect(hiddenLayers.map((l) => [l.id, l.src])).toEqual([
      ["armLeft-hidden-arms", LEFT],
      ["armRight-hidden-arms", RIGHT],
    ]);
    expect(hiddenLayers[0].x).toBeLessThan(hiddenLayers[1].x);

    // Practice-world arms use the #523/#524 split left/right cel-shaded gauntlets with unsplit fallback.
    expect(
      armsSrcs(
        "noctharn",
        resolveBattleCreatureParts("noctharn", [{ part: "arms", skillId: "dusk-claws", ex: false }]),
      ),
    ).toEqual([
      "/assets/creatures/noctharn/arms/dusk-claws-left.png",
      "/assets/creatures/noctharn/arms/dusk-claws-right.png",
    ]);

    // Single unsplit server arms URL (no left/right fields) keeps the single-layer path.
    expect(
      armsSrcs(
        "noctharn",
        resolveBattleCreatureParts("noctharn", [
          { part: "arms", skillId: "s1-single-arms", ex: false, classId: "noctharn", rarePartArtUrl: SINGLE },
        ]),
      ),
    ).toEqual([SINGLE]);
  });
});
