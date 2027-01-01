import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import {
  buildCreatureLayers,
  CREATURE_CLASS_IDS,
  CREATURE_NATIVE_SIZE,
  CREATURE_Z_ORDER,
  CreatureSprite,
  getClassSockets,
  getDefaultPartForSlot,
  getPartVisualAsset,
  isSafeArtUrl,
  isUndiscoveredSkillCard,
  lookupPracticeSkillByName,
  resolveHiddenPartVisual,
  resolveSidedPartArtUrls,
  resolveSkillCardVisual,
  SkillCard,
  skillCardArtSrc,
} from "./index";

describe("Season 1 Seed server-first skillLookup & visual asset decoupling (#522)", () => {
  test("resolveSkillCardVisual strictly prioritizes server name, classId, rarity, description, originStory, and rareArtUrl over practice lookup", () => {
    // Override an existing practice-world rare skill ("sunfire-halo") with completely different Season 1 server fields.
    const overridden = resolveSkillCardVisual({
      skillId: "sunfire-halo",
      name: "Tidal Crest",
      classId: "thalune",
      part: "crown",
      rarity: "common",
      description: "Server-sent water barrier.",
      originStory: "Forged where warm river mist meets the open reef.",
      artAssetKey: "dew-drops",
      rareArtUrl: "https://storage.ancestra.test/private/rare-card-01.png",
      rarePartArtUrl: "https://storage.ancestra.test/private/rare-part-01.png",
    });

    expect(overridden.name).toBe("Tidal Crest");
    expect(overridden.classId).toBe("thalune");
    expect(overridden.rootClassId).toBe("thalune");
    expect(overridden.part).toBe("crown");
    expect(overridden.rarity).toBe("common");
    expect(overridden.rare).toBe(false);
    expect(overridden.description).toBe("Server-sent water barrier.");
    expect(overridden.originStory).toBe("Forged where warm river mist meets the open reef.");
    expect(overridden.artAssetKey).toBe("dew-drops");
    expect(overridden.artUrl).toBe("https://storage.ancestra.test/private/rare-card-01.png");
    expect(overridden.partArtUrl).toBe("https://storage.ancestra.test/private/rare-part-01.png");
  });

  test("resolves brand-new Season 1 generated skill IDs not present in SKILL_VISUAL_LOOKUP", () => {
    // Common/uncommon Season 1 skill reusing one of today's art pictures via artAssetKey.
    const reusedCommon = resolveSkillCardVisual({
      skillId: "s1-zephyrn-gale-spiral",
      name: "Gale Spiral",
      classId: "zephyrn",
      part: "tail",
      rarity: "uncommon",
      artAssetKey: "breeze-streamer",
      originStory: "Twists updrafts off cliff walls.",
    });

    expect(reusedCommon.name).toBe("Gale Spiral");
    expect(reusedCommon.classId).toBe("zephyrn");
    expect(reusedCommon.rootClassId).toBe("zephyrn");
    expect(reusedCommon.rare).toBe(false);
    expect(reusedCommon.rarity).toBe("uncommon");
    expect(reusedCommon.artUrl).toBe("/assets/skill-cards/zephyrn/breeze-streamer.png");
    expect(reusedCommon.partArtUrl).toBe("/assets/creatures/zephyrn/tail/breeze-streamer.png");

    // Rare Season 1 skill served with private Convex URLs for both card and body part.
    const sealedRare = resolveSkillCardVisual({
      skillId: "s1-rare-7f9a",
      name: "Obsidian Verdict",
      classId: "noctharn",
      part: "arms",
      rarity: "rare",
      rareArtUrl: "https://live.ancestra.test/api/rare-art/card-7f9a",
      rarePartArtUrl: "https://live.ancestra.test/api/rare-art/part-7f9a",
      partBackArtUrl: "https://live.ancestra.test/api/rare-art/part-7f9a-back",
    });

    expect(sealedRare.rare).toBe(true);
    expect(sealedRare.rarity).toBe("rare");
    expect(sealedRare.artUrl).toBe("https://live.ancestra.test/api/rare-art/card-7f9a");
    expect(sealedRare.partArtUrl).toBe("https://live.ancestra.test/api/rare-art/part-7f9a");
    expect(sealedRare.partBackArtUrl).toBe("https://live.ancestra.test/api/rare-art/part-7f9a-back");
  });

  test("falls back gracefully to practice lookup when server fields are omitted", () => {
    const practice = resolveSkillCardVisual({ skillId: "sunfire-halo" });
    expect(practice.name).toBe("Sunfire Halo");
    expect(practice.classId).toBe("emberoth");
    expect(practice.part).toBe("crown");
    expect(practice.rare).toBe(true);
    expect(practice.artUrl).toBe("/assets/skill-cards/emberoth/sunfire-halo.png");
    expect(practice.partArtUrl).toBe("/assets/creatures/emberoth/crown/sunfire-halo.png");

    expect(lookupPracticeSkillByName("crown", "Sunfire Halo", "emberoth")?.skillId).toBe("sunfire-halo");
    expect(getDefaultPartForSlot("briaroth", "mantle")).toEqual({
      skillId: "seed-husk",
      classId: "briaroth",
      part: "mantle",
    });
  });

  test("getPartVisualAsset and skillCardArtSrc prefer safe rareArtUrl and reject unsafe URL schemes", () => {
    expect(isSafeArtUrl("https://cdn.example/art.png")).toBe(true);
    expect(isSafeArtUrl("/assets/creatures/emberoth/crown/spark-tuft.png")).toBe(true);
    expect(isSafeArtUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isSafeArtUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeArtUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeArtUrl("")).toBe(false);

    expect(
      getPartVisualAsset("emberoth", "crown", "spark-tuft", "https://cdn.example/s1/rare-crown.png"),
    ).toBe("https://cdn.example/s1/rare-crown.png");
    expect(getPartVisualAsset("emberoth", "crown", "spark-tuft", "javascript:alert(1)")).toBe(
      "/assets/creatures/emberoth/crown/spark-tuft.png",
    );
    expect(getPartVisualAsset("gravorn", "arms")).toBe("/assets/creatures/gravorn/arms/pebble-knuckles.png");
    expect(getPartVisualAsset("wanderyn", "arms")).toBeNull();

    expect(skillCardArtSrc("sunfire-halo", "emberoth", "https://cdn.example/s1/rare-card.png")).toBe(
      "https://cdn.example/s1/rare-card.png",
    );
    expect(skillCardArtSrc("sunfire-halo", "emberoth", "javascript:evil()")).toBe(
      "/assets/skill-cards/emberoth/sunfire-halo.png",
    );
  });

  test("CreatureSprite and SkillCard render Season 1 server rareArtUrl, artAssetKey, rarity, and originStory", () => {
    const layers = buildCreatureLayers("thalune", [
      {
        skillId: "s1-rare-crown",
        classId: "emberoth",
        part: "crown",
        artUrl: "https://cdn.example/s1/part-rare-crown.png",
      },
      {
        skillId: "s1-reused-mantle",
        classId: "briaroth",
        part: "mantle",
        artAssetKey: "vine-drape",
        backArtUrl: "https://cdn.example/s1/part-rare-mantle-back.png",
      },
    ]);

    expect(layers.find((l) => l.id === "crown-s1-rare-crown")?.src).toBe(
      "https://cdn.example/s1/part-rare-crown.png",
    );
    expect(layers.find((l) => l.id === "mantle-s1-reused-mantle")?.src).toBe(
      "/assets/creatures/briaroth/mantle/vine-drape.png",
    );
    expect(layers.find((l) => l.id === "mantleBack-s1-reused-mantle")?.src).toBe(
      "https://cdn.example/s1/part-rare-mantle-back.png",
    );

    const spriteHtml = renderToStaticMarkup(
      <CreatureSprite
        classId="thalune"
        parts={[
          {
            skillId: "s1-rare-crown",
            classId: "emberoth",
            part: "crown",
            artUrl: "https://cdn.example/s1/part-rare-crown.png",
          },
        ]}
      />,
    );
    expect(spriteHtml).toContain('src="https://cdn.example/s1/part-rare-crown.png"');

    const cardHtml = renderToStaticMarkup(
      <SkillCard
        skillId="s1-unknown-id"
        name="Cinder Omen"
        rootClassId="emberoth"
        partSlot="mantle"
        rarity="rare"
        mode="lore"
        size="inspector"
        originStory="Born inside the quiet glow before eruption."
        rareArtUrl="https://cdn.example/s1/card-cinder-omen.png"
        description="Burns all enemies for 2 rounds."
      />,
    );
    expect(cardHtml).toContain("Cinder Omen");
    expect(cardHtml).toContain("anc-skill-card--rare");
    expect(cardHtml).toContain('data-rarity="rare"');
    expect(cardHtml).toContain('data-rare="true"');
    expect(cardHtml).toContain('src="https://cdn.example/s1/card-cinder-omen.png"');
    expect(cardHtml).toContain('data-skill-origin="true"');
    expect(cardHtml).toContain("Born inside the quiet glow before eruption.");
    expect(cardHtml).not.toContain("\u2014");
  });

  test("undiscovered '?' skill cards mask all metadata while resolveHiddenPartVisual preserves server partArtUrl on the sprite", () => {
    expect(isUndiscoveredSkillCard({ hidden: true })).toBe(true);
    expect(isUndiscoveredSkillCard({ discovered: false })).toBe(true);
    expect(isUndiscoveredSkillCard({ known: false })).toBe(true);
    expect(isUndiscoveredSkillCard({ name: "?" })).toBe(true);
    expect(isUndiscoveredSkillCard({ hidden: false, discovered: true, name: "Sunfire Halo" })).toBe(false);

    const hiddenPart = resolveHiddenPartVisual(
      {
        part: "crown",
        skillId: "secret-never-leak",
        classId: "emberoth",
        partArtUrl: "https://cdn.example/s1/rare-part-crown.png",
      },
      "thalune",
    );
    expect(hiddenPart).toMatchObject({
      skillId: "hidden-crown",
      classId: "emberoth",
      part: "crown",
      artUrl: "https://cdn.example/s1/rare-part-crown.png",
    });

    const layers = buildCreatureLayers("thalune", hiddenPart ? [hiddenPart] : []);
    expect(layers.find((l) => l.id === "crown-hidden-crown")?.src).toBe(
      "https://cdn.example/s1/rare-part-crown.png",
    );

    const mysteryHtml = renderToStaticMarkup(
      <SkillCard
        skillId="secret-never-leak"
        name="Secret Skill"
        description="Must stay hidden."
        originStory="Hidden story."
        discovered={false}
        partSlot="crown"
        rareArtUrl="https://cdn.example/s1/secret-card.png"
      />,
    );
    expect(mysteryHtml).toContain('data-mystery="true"');
    expect(mysteryHtml).toContain(">?<");
    expect(mysteryHtml).not.toContain("Secret Skill");
    expect(mysteryHtml).not.toContain("Must stay hidden.");
    expect(mysteryHtml).not.toContain("Hidden story.");
    expect(mysteryHtml).not.toContain("secret-never-leak");
    expect(mysteryHtml).not.toContain("secret-card.png");
  });
});

describe("Left/right part art for server-sent rare arms (#536, #523)", () => {
  const LEFT = "https://cdn.example/s1/rare-arms-left.png";
  const RIGHT = "https://cdn.example/s1/rare-arms-right.png";
  const SINGLE = "https://cdn.example/s1/arms-single.png";
  const RARE_SINGLE = "https://cdn.example/s1/rare-arms-single.png";
  const isArmLayerId = (id: string) =>
    id.startsWith("armLeft-") || id.startsWith("armRight-") || id.startsWith("arms-");
  const armsLayers = (layers: ReturnType<typeof buildCreatureLayers>) =>
    layers.filter((l) => isArmLayerId(l.id)).map((l) => ({ id: l.id, src: l.src }));

  test("left and right both given: each hand mounts on its own armLeft / armRight socket across all 7 bodies", () => {
    const visual = resolveSkillCardVisual({
      skillId: "s1-rare-hands",
      classId: "noctharn",
      part: "arms",
      partArtUrlLeft: LEFT,
      partArtUrlRight: RIGHT,
    });
    expect(visual.partArtUrlLeft).toBe(LEFT);
    expect(visual.partArtUrlRight).toBe(RIGHT);

    expect(CREATURE_CLASS_IDS).toHaveLength(7);
    for (const bodyClassId of CREATURE_CLASS_IDS) {
      const sockets = getClassSockets(bodyClassId);
      const rightFacing = buildCreatureLayers(
        bodyClassId,
        [{ skillId: "s1-rare-hands", classId: "noctharn", part: "arms", artUrlLeft: LEFT, artUrlRight: RIGHT }],
        { facing: "right" },
      );
      expect(armsLayers(rightFacing), bodyClassId).toEqual([
        { id: "armLeft-s1-rare-hands", src: LEFT },
        { id: "armRight-s1-rare-hands", src: RIGHT },
      ]);

      const leftLayer = rightFacing.find((x) => x.id === "armLeft-s1-rare-hands")!;
      const rightLayer = rightFacing.find((x) => x.id === "armRight-s1-rare-hands")!;
      expect(leftLayer.x, `${bodyClassId} armLeft.x`).toBeCloseTo(sockets.armLeft.x, 5);
      expect(leftLayer.y, `${bodyClassId} armLeft.y`).toBeCloseTo(sockets.armLeft.y, 5);
      expect(leftLayer.width, `${bodyClassId} armLeft.width`).toBeCloseTo(sockets.armLeft.width!, 5);
      expect(leftLayer.height, `${bodyClassId} armLeft.height`).toBeCloseTo(sockets.armLeft.height!, 5);
      expect(leftLayer.zIndex, `${bodyClassId} armLeft.zIndex`).toBe(CREATURE_Z_ORDER.armLeft);

      expect(rightLayer.x, `${bodyClassId} armRight.x`).toBeCloseTo(sockets.armRight.x, 5);
      expect(rightLayer.y, `${bodyClassId} armRight.y`).toBeCloseTo(sockets.armRight.y, 5);
      expect(rightLayer.width, `${bodyClassId} armRight.width`).toBeCloseTo(sockets.armRight.width!, 5);
      expect(rightLayer.height, `${bodyClassId} armRight.height`).toBeCloseTo(sockets.armRight.height!, 5);
      expect(rightLayer.zIndex, `${bodyClassId} armRight.zIndex`).toBe(CREATURE_Z_ORDER.armRight);

      // Left and right hand pictures strictly land on separate sockets (never stacked on one shared spot).
      expect(leftLayer.x, `${bodyClassId} armLeft < armRight`).toBeLessThan(rightLayer.x);
      expect(leftLayer.zIndex, `${bodyClassId} distinct zIndex`).not.toBe(rightLayer.zIndex);

      // Facing left mirrors both hand sockets cleanly around the 96-unit canvas center.
      const leftFacing = buildCreatureLayers(
        bodyClassId,
        [{ skillId: "s1-rare-hands", classId: "noctharn", part: "arms", artUrlLeft: LEFT, artUrlRight: RIGHT }],
        { facing: "left" },
      );
      const mirroredLeft = leftFacing.find((x) => x.id === "armLeft-s1-rare-hands")!;
      const mirroredRight = leftFacing.find((x) => x.id === "armRight-s1-rare-hands")!;
      expect(mirroredLeft.flipX, `${bodyClassId} mirrored armLeft flipX`).toBe(true);
      expect(mirroredRight.flipX, `${bodyClassId} mirrored armRight flipX`).toBe(true);
      expect(mirroredLeft.x, `${bodyClassId} mirrored armLeft.x`).toBeCloseTo(
        CREATURE_NATIVE_SIZE - sockets.armLeft.x - sockets.armLeft.width!,
        5,
      );
      expect(mirroredRight.x, `${bodyClassId} mirrored armRight.x`).toBeCloseTo(
        CREATURE_NATIVE_SIZE - sockets.armRight.x - sockets.armRight.width!,
        5,
      );

      // Undiscovered "?" rare arms also mount each hidden hand picture on its own socket with zero skillId leak.
      const hidden = resolveHiddenPartVisual(
        { part: "arms", skillId: "s1-secret-hands", rarePartArtUrlLeft: LEFT, rarePartArtUrlRight: RIGHT },
        bodyClassId,
      );
      const hiddenLayers = buildCreatureLayers(bodyClassId, hidden ? [hidden] : [], { facing: "right" });
      const hiddenLeft = hiddenLayers.find((x) => x.id === "armLeft-hidden-arms")!;
      const hiddenRight = hiddenLayers.find((x) => x.id === "armRight-hidden-arms")!;
      expect(hiddenLeft.src, `${bodyClassId} hidden armLeft.src`).toBe(LEFT);
      expect(hiddenRight.src, `${bodyClassId} hidden armRight.src`).toBe(RIGHT);
      expect(hiddenLeft.x, `${bodyClassId} hidden armLeft.x`).toBeCloseTo(sockets.armLeft.x, 5);
      expect(hiddenRight.x, `${bodyClassId} hidden armRight.x`).toBeCloseTo(sockets.armRight.x, 5);
    }
  });

  test("only partArtUrl given: unchanged single-picture behavior", () => {
    const visual = resolveSkillCardVisual({ skillId: "s1-arms", classId: "noctharn", part: "arms", partArtUrl: SINGLE });
    expect(visual.partArtUrl).toBe(SINGLE);
    expect(visual.partArtUrlLeft).toBeNull();
    expect(visual.partArtUrlRight).toBeNull();
    expect(resolveSidedPartArtUrls("arms", { partArtUrl: SINGLE } as never)).toEqual({ left: null, right: null });

    const layers = buildCreatureLayers("noctharn", [
      { skillId: "s1-arms", classId: "noctharn", part: "arms", artUrl: SINGLE },
    ]);
    expect(armsLayers(layers)).toEqual([{ id: "arms-s1-arms", src: SINGLE }]);
    const singleLayer = layers.find((x) => x.id === "arms-s1-arms")!;
    expect(singleLayer.zIndex).toBe(CREATURE_Z_ORDER.arms);
    expect(singleLayer.width).toBe(CREATURE_NATIVE_SIZE);
    expect(singleLayer.height).toBe(CREATURE_NATIVE_SIZE);
  });

  test("only Left given: right uses partArtUrl, or the practice default when absent", () => {
    const withSingle = resolveSkillCardVisual({
      skillId: "s1-arms",
      classId: "noctharn",
      part: "arms",
      partArtUrl: SINGLE,
      partArtUrlLeft: LEFT,
    });
    expect(withSingle.partArtUrlLeft).toBe(LEFT);
    expect(withSingle.partArtUrlRight).toBe(SINGLE);
    const singleFallbackLayers = buildCreatureLayers("noctharn", [
      { skillId: "s1-arms", classId: "noctharn", part: "arms", artUrl: SINGLE, artUrlLeft: LEFT },
    ]);
    expect(armsLayers(singleFallbackLayers)).toEqual([
      { id: "armLeft-s1-arms", src: LEFT },
      { id: "armRight-s1-arms", src: SINGLE },
    ]);
    const sockets = getClassSockets("noctharn");
    expect(singleFallbackLayers.find((x) => x.id === "armLeft-s1-arms")?.x).toBeCloseTo(sockets.armLeft.x, 5);
    expect(singleFallbackLayers.find((x) => x.id === "armRight-s1-arms")?.x).toBeCloseTo(sockets.armRight.x, 5);

    const noSingle = resolveSkillCardVisual({ classId: "noctharn", part: "arms", partArtUrlLeft: LEFT });
    expect(noSingle.partArtUrlRight).toBe("/assets/creatures/noctharn/arms/dusk-claws.png");

    // Undiscovered "?" arms: the opaque layer id must never become the fallback file name.
    const hidden = resolveHiddenPartVisual({ part: "arms", partArtUrlLeft: LEFT }, "noctharn");
    expect(hidden).toMatchObject({ skillId: "hidden-arms", classId: "noctharn", artUrlLeft: LEFT });
    expect(armsLayers(buildCreatureLayers("noctharn", hidden ? [hidden] : []))).toEqual([
      { id: "armLeft-hidden-arms", src: LEFT },
      { id: "armRight-hidden-arms", src: "/assets/creatures/noctharn/arms/dusk-claws.png" },
    ]);
  });

  test("rare fields beat non-rare fields on each side, and sided fields beat the single picture", () => {
    const RARE_LEFT = "https://cdn.example/s1/rare-only-left.png";
    const visual = resolveSkillCardVisual({
      classId: "noctharn",
      part: "arms",
      rarePartArtUrl: RARE_SINGLE,
      partArtUrl: SINGLE,
      partArtUrlLeft: LEFT,
      rarePartArtUrlLeft: RARE_LEFT,
    });
    expect(visual.partArtUrlLeft).toBe(RARE_LEFT);
    expect(visual.partArtUrlRight).toBe(RARE_SINGLE);

    const hidden = resolveHiddenPartVisual(
      { part: "arms", partArtUrlRight: "https://cdn.example/card-right.png" },
      "noctharn",
      { part: "arms", rarePartArtUrlRight: RIGHT, partArtUrlRight: "https://cdn.example/look-right.png" },
    );
    expect(hidden?.artUrlRight).toBe(RIGHT);
  });

  test("an unsafe URL is rejected and falls through to the next level", () => {
    const visual = resolveSkillCardVisual({
      classId: "noctharn",
      part: "arms",
      partArtUrl: SINGLE,
      rarePartArtUrlLeft: "javascript:alert(1)",
      partArtUrlLeft: LEFT,
      partArtUrlRight: "javascript:alert(2)",
    });
    expect(visual.partArtUrlLeft).toBe(LEFT);
    expect(visual.partArtUrlRight).toBe(SINGLE);

    const allUnsafe = resolveSkillCardVisual({
      classId: "noctharn",
      part: "arms",
      partArtUrl: SINGLE,
      partArtUrlLeft: "javascript:alert(1)",
      rarePartArtUrlRight: "javascript:alert(2)",
    });
    expect(allUnsafe.partArtUrlLeft).toBeNull();
    expect(allUnsafe.partArtUrlRight).toBeNull();
    expect(allUnsafe.partArtUrl).toBe(SINGLE);
    expect(resolveHiddenPartVisual({ part: "arms", partArtUrlLeft: "javascript:alert(1)" }, "noctharn")).toEqual(
      getDefaultPartForSlot("noctharn", "arms"),
    );
  });

  test("left/right fields only split the arms slot", () => {
    expect(resolveSidedPartArtUrls("crown", { partArtUrlLeft: LEFT, partArtUrlRight: RIGHT })).toEqual({
      left: null,
      right: null,
    });
    const crown = resolveSkillCardVisual({ classId: "noctharn", part: "crown", partArtUrlLeft: LEFT });
    expect(crown.partArtUrlLeft).toBeNull();
  });
});
