import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { FaceOf, FacesProvider } from "./faces";

const picture = new Uint8Array([0xff, 0xd8, 0xff]).buffer;
const draw = (people: Parameters<typeof FacesProvider>[0]["people"], name: string) =>
  renderToStaticMarkup(
    <FacesProvider people={people}>
      <FaceOf name={name} />
    </FacesProvider>,
  );

test("whoever chose a picture is shown with it, and everybody else with their letter", () => {
  const people = [{ name: "Alder", picture }, { name: "Birch" }];
  expect(draw(people, "Alder")).toMatch(/<img class="anc-faceimg" src="blob:[^"]+"[^>]*>$/);
  expect(draw(people, "Birch")).toBe("B");
  expect(draw(undefined, "Alder")).toBe("A");
});

test("two players with one name keep their letter, so nobody gets the wrong face", () => {
  expect(draw([{ name: "Alder", picture }, { name: "Alder" }], "Alder")).toBe("A");
});
