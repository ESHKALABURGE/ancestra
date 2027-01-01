// What a family tree says: who the lines lead to, and in which words. Every number and every name is the server's.
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import { BODY_PARTS, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { shortName, type Drawn } from "./CreatureLook";
import { creatureName } from "./creatureName";
import type { Tree, TreeNode } from "./familyLayout";

export type FamilyView = NonNullable<FunctionReturnType<typeof api.family.tree>>;
export type Member = FamilyView["members"][number];
export type OwnMember = Extract<Member, { mine: true }>;
export type MemberId = Member["id"];

/** Back to where it comes from, or on to who comes from it. */
export type Way = "back" | "on";
export const SOMEBODY_ELSES = "Another player's";

/** The large name: its own, or its class while it has none. */
export const nameOf = (member: Member): string => (member.mine ? shortName({ name: member.name, className: member.className }) : SOMEBODY_ELSES);
/** The name for a label, with the class behind it. */
export const fullName = (member: Member): string => (member.mine ? creatureName(member) : SOMEBODY_ELSES);

export const counted = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const generations = (count: number) => counted(count, "generation");

/** One direction of the family, from the creature that was opened. */
export function treeOf(view: FamilyView, way: Way): Tree {
  const side = way === "back" ? "ancestor" : "descendant";
  const members = view.members.filter((one) => one.side === "self" || one.side === side);
  const children = new Map<string, string[]>();
  if (way === "on") {
    for (const child of members) {
      if (!child.mine) continue;
      for (const parent of new Set<string>(child.parentIds)) children.set(parent, [...(children.get(parent) ?? []), child.id]);
    }
  }
  const nextTo = (one: Member): readonly string[] => (way === "on" ? (children.get(one.id) ?? []) : one.mine ? [...new Set(one.parentIds)] : []);
  return new Map(members.map((one): [string, TreeNode] => [one.id, { id: one.id, most: one.most, next: nextTo(one) }]));
}

/** Where a line starts: with a creature that was not bred, or where nobody can look any further. */
export const isFirst = (member: Member) => !member.mine || member.parentIds.length === 0;

/**
 * Who the player can go through one by one, the most interesting first. Back: every first creature of its family, the
 * starter before the others and then the ones furthest away. On: everybody that comes from it, first who is still here.
 */
export function endsOf(view: FamilyView, way: Way): Member[] {
  const since = (one: Member) => (one.mine ? one.createdAt : Infinity);
  if (way === "back") {
    const starter = (one: Member) => Number(one.mine && one.origin === "starter");
    return view.members.filter((one) => one.side === "ancestor" && isFirst(one)).sort((a, b) => starter(b) - starter(a) || b.most - a.most || since(a) - since(b));
  }
  const here = (one: Member) => Number(one.mine && !one.released);
  return view.members.filter((one) => one.side === "descendant").sort((a, b) => here(b) - here(a) || b.most - a.most || since(b) - since(a));
}

/** The parts that only this parent and the child share, and not the other parent. */
export function sharedWith(child: Member, parent: Member): BodyPart[] {
  if (!child.mine || !child.from) return [];
  const [first, second] = child.parentIds;
  if (first === second) return [];
  const side = parent.id === first ? "first" : parent.id === second ? "second" : null;
  return side === null ? [] : BODY_PARTS.filter((part) => child.from![part] === side);
}

/** The parts neither parent has: a mutation brought them, or they took the place of a rare skill on a part that was not gold. */
export const newParts = (child: Member): BodyPart[] => (child.mine && child.from ? BODY_PARTS.filter((part) => child.from![part] === "new") : []);

/** The parts that are the same on everybody along a line, and that came down that line at every step. */
export function keptAlong(view: FamilyView, line: readonly string[], way: Way): BodyPart[] {
  const at = new Map<string, Member>(view.members.map((one) => [one.id, one]));
  const steps = line.slice(1).map((far, index) => {
    const [near, away] = [at.get(line[index]!)!, at.get(far)!];
    return way === "back" ? sharedWith(near, away) : sharedWith(away, near);
  });
  return steps.length === 0 ? [] : BODY_PARTS.filter((part) => steps.every((parts) => parts.includes(part)));
}

/** What stands above the large name: "6 generations from". */
export const aboveName = (member: Member, way: Way): string => (way === "back" ? `${generations(member.most)} from` : `${generations(member.most)} later`);

/** How it came to be here, in a few words. */
export function originWords(member: Member): string {
  if (!member.mine) return "The line goes on where you cannot look.";
  if (member.origin === "starter") return "Your starter.";
  if (member.origin === "captured") return "Caught in the wild.";
  return "";
}

/** The size of the family, next to the creature's name. */
export function sizeWords(view: FamilyView, way: Way): string {
  if (way === "back") return view.ancestors === 0 ? "" : `${generations(view.back)}, ${counted(view.ancestors, "ancestor")}`;
  if (view.descendants === 0) return "";
  const own = view.members[0];
  const children = own?.mine ? counted(own.children, "child", "children") : "";
  const all = counted(view.descendants, "descendant");
  return [children, view.living === view.descendants ? all : `${all}, ${view.living} still here`].filter(Boolean).join(", ");
}

/** Everything a face in the tree is, for somebody who cannot see it. */
export function memberLabel(member: Member, way: Way): string {
  const away = member.side === "self" ? null : `${generations(member.most)} ${way === "back" ? "back" : "later"}`;
  const kind = !member.mine ? null : member.origin === "starter" ? "your starter" : member.origin === "captured" ? "caught in the wild" : null;
  return [fullName(member), away, kind, member.mine && member.released ? "released" : null].filter(Boolean).join(", ");
}

/** A member as something that can be drawn. */
export const drawn = (view: FamilyView, member: OwnMember): Drawn => ({
  name: member.name,
  className: member.className,
  classId: member.classId,
  parts: BODY_PARTS.map((part) => {
    const skillId = member.skillIds[part];
    const skill = view.skills[skillId];
    return { part, skillId, ex: false, skill: skill ? { name: skill.name, ...skill.look } : null };
  }),
});
