import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Rarity, rarityLevel, rarityName } from "./Rarity";
import { SkillCard } from "./SkillCard";
import { softLookCss } from "./softLook";

const gems = (html: string) => html.match(/<i><\/i>/g)?.length ?? 0;

test("each level has one more gem, and levels the game does not have yet go on in the same way", () => {
  expect([1, 2, 3, 4, 5].map((level) => gems(renderToStaticMarkup(<Rarity level={level} />)))).toEqual([1, 2, 3, 4, 5]);
  expect(["common", "Uncommon", " rare ", 4].map((rarity) => rarityLevel(rarity))).toEqual([1, 2, 3, 4]);
  expect([1, 2, 3, 4, null].map(rarityName)).toEqual(["common", "uncommon", "rare", "rarity 4", null]);
});

test("a skill that is only known not to be rare gets no gems: it can be common or uncommon", () => {
  expect(rarityLevel(undefined, false)).toBeNull();
  expect(rarityLevel(undefined, true)).toBe(3);
  expect(rarityLevel("legendary", false)).toBeNull();
  expect(gems(renderToStaticMarkup(<Rarity level={null} />))).toBe(0);
});

test("bronze, silver and gold are three different borders, and only the rarest glow", () => {
  const metal = (level: number) => /--anc-metal: (#\w+)/.exec(softLookCss.split(`.anc-rarity[data-level="${level}"]`)[1]!)![1];
  expect(new Set([1, 2, 3].map(metal)).size).toBe(3);
  const own = (level: number) => new RegExp(`\\.anc-rarity\\[data-level="${level}"\\][^{]*\\{([^}]*)\\}`).exec(softLookCss)![1]!;
  expect(own(2)).not.toContain("0 0 14px");
  expect(own(3)).toContain("0 0 14px");
});

test("a card says its rarity in a word as well, and an unknown card gives nothing away", () => {
  const card = renderToStaticMarkup(<SkillCard skillId="made-up" name="Made-up" rarity="uncommon" rootClassId="emberoth" />);
  expect(gems(card)).toBe(2);
  expect(card).toContain('<span class="anc-sr-only">uncommon</span>');
  const hidden = renderToStaticMarkup(<SkillCard discovered={false} name="?" rarity="rare" rare rootClassId="emberoth" />);
  expect(hidden).not.toContain("anc-rarity");
  expect(hidden.toLowerCase()).not.toContain("rare");
});
