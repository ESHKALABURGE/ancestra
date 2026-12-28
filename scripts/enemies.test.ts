import { expect, test } from "vitest";
import briaroth from "../content/classes/briaroth.json";
import emberoth from "../content/classes/emberoth.json";
import gravorn from "../content/classes/gravorn.json";
import land from "../content/encounters/region-1-land.json";
import practiceBoss from "../content/encounters/region-2-practice-boss.json";
import region2Land from "../content/encounters/region-2-land.json";
import noctharn from "../content/classes/noctharn.json";
import region1 from "../content/regions/region-1.json";
import region2 from "../content/regions/region-2.json";
import thalune from "../content/classes/thalune.json";
import zephyrn from "../content/classes/zephyrn.json";
import { fightsIn, type World } from "./enemyFights";

const world = {
  classes: [briaroth, emberoth, gravorn, noctharn, thalune, zephyrn],
  tables: [land, region2Land],
  bosses: [practiceBoss],
  regions: [region1, region2],
} as unknown as World;

test("it plays wild fights and boss fights to the end, and the same fights give the same counts", () => {
  const play = fightsIn(world);
  for (const against of ["region-1-land", "region-2-boss"]) {
    const question = { name: "", against, team: against === "region-2-boss" ? "good" : { starter: "zephyrn" }, from: 0, to: 2 } as const;
    const { milliseconds: _first, ...first } = play(question);
    const { milliseconds: _second, ...second } = play(question);
    expect(first).toEqual(second);
    expect(first).toMatchObject({ fights: 2 });
    expect(first["wild moves"]).toBeGreaterThan(0);
  }
}, 60_000);
