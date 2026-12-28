import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState, type ReactNode } from "react";
import { api } from "../../../../convex/_generated/api";
import { BODY_PARTS, type BodyPart } from "../../../../packages/contracts/src/index.ts";
import { Badge, Button, formatEnergy } from "../ui-kit";
import { ConfirmButton } from "./ConfirmButton";
import { PART_NAMES } from "./CreatureDetails";
import type { OwnCreature } from "./CreatureLook";
import { creatureName } from "./creatureName";
import { Over } from "./Over";
import { movement, tryMovement } from "../ui-kit/puppet/movement";
import { skillName } from "./skillNames";
import { TestToolsStyles } from "./testToolsStyles";
import { useSending } from "./useSending";

// Buttons to try everything in minutes instead of weeks (convex/testTools.ts). The server says whether they work here.
// It answers null once the game is not being tried out any more, and then nothing on this page is shown.

export type Tools = NonNullable<FunctionReturnType<typeof api.testTools.mine>>;

/** "Make EX", where a skill is looked at. For the first of these creatures that has the skill and not as EX yet. */
export function MakeEx({ creatures, skillId }: { creatures: readonly OwnCreature[]; skillId: string | undefined }) {
  const tools = useQuery(api.testTools.mine);
  const makeEx = useMutation(api.testTools.makeEx);
  const { message, sending, send } = useSending();
  const found = creatures.flatMap((creature) => creature.parts.filter((part) => part.skillId === skillId && part.skill && !part.ex).map(({ part }) => ({ creature, part })))[0];
  if (!tools || !found) return null;
  const name = creatureName(found.creature);
  return (
    <div className="anc-tt-ex">
      <TestToolsStyles />
      <Button size="small" disabled={sending} aria-label={`Make EX on ${name}`} onClick={() => send(() => makeEx({ creatureId: found.creature.id, bodyPart: found.part }))}>
        Make EX
      </Button>
      <Badge>Test</Badge>
      <p role="status">{message}</p>
    </div>
  );
}

export interface TestToolsViewProps {
  tools: Tools;
  me: { energy: number; totalLevel: number };
  sending: boolean;
  /** What the last tool did, or why it was refused. */
  message: string | null;
  does: {
    energy: () => void;
    reachLevel: (opens: string) => void;
    raiseSkill: (lifeSkillId: string, levels: number) => void;
    makeCreature: (classId: string | undefined, parts: Partial<Record<BodyPart, string>>) => void;
    surprise: (rare: boolean) => void;
    fillTeam: () => void;
    visitBoss: (boss: number) => void;
    markBoss: (boss: number, beaten: boolean) => void;
    endDay: () => void;
    runOutMyTime: () => void;
    startOver: () => void;
  };
}

const STEPS = [1, 5, 10];

/** Shows creatures the other way, on this device only: to compare the two. */
function MovementChoice() {
  const [kind, setKind] = useState(movement.kind);
  const choose = (next: typeof kind) => {
    tryMovement(next);
    setKind(next);
  };
  return (
    <div className="anc-tt__row">
      <Button size="small" aria-pressed={kind === "whole"} variant={kind === "whole" ? "primary" : "secondary"} onClick={() => choose("whole")}>
        In one piece
      </Button>
      <Button size="small" aria-pressed={kind === "limbs"} variant={kind === "limbs" ? "primary" : "secondary"} onClick={() => choose("limbs")}>
        Arms and tail too
      </Button>
    </div>
  );
}

/** A few tools under a heading. What a tool did is said under the ones it belongs to, where the player is looking. */
function Section({ title, pressedIn, onPress, message, children }: { title: string; pressedIn: string | null; onPress: (title: string) => void; message: string | null; children: ReactNode }) {
  return (
    <section aria-label={title} onClickCapture={() => onPress(title)}>
      <h3 className="anc-orn">{title}</h3>
      {children}
      <p className="anc-tt__said" role="status">
        {pressedIn === title ? message : null}
      </p>
    </section>
  );
}

export function TestToolsView({ tools, me, sending, message, does }: TestToolsViewProps) {
  const [skill, setSkill] = useState<string>(tools.lifeSkills[0]?.id ?? "");
  const [classId, setClassId] = useState("");
  const [parts, setParts] = useState<Partial<Record<BodyPart, string>>>({});
  const [pressedIn, setPressedIn] = useState<string | null>(null);
  const button = { size: "small", disabled: sending } as const;
  const told = { pressedIn, onPress: setPressedIn, message };
  return (
    <>
      <header>
        <h2>
          Test tools <Badge>Test</Badge>
        </h2>
        <p className="anc-quiet">Until Season 1, and only for your own things.</p>
        <p>
          Energy <b>{formatEnergy(me.energy)}</b>, total level <b>{me.totalLevel}</b>
        </p>
      </header>

      <Section title="Energy and levels" {...told}>
        <div className="anc-tt__row">
          <Button {...button} onClick={does.energy}>
            +{tools.energy} energy
          </Button>
          {tools.opens.map(({ id, name, level, reached }) => (
            <Button key={id} {...button} disabled={sending || reached} onClick={() => does.reachLevel(id)}>
              {name}, level {level}
            </Button>
          ))}
        </div>
        <div className="anc-tt__row anc-tt__levels">
          <select aria-label="Real-life skill" value={skill} onChange={(event) => setSkill(event.target.value)}>
            {tools.lifeSkills.map(({ id, level }) => (
              <option key={id} value={id}>
                {skillName(id)}, level {level}
              </option>
            ))}
          </select>
          {STEPS.map((levels) => (
            <Button key={levels} {...button} aria-label={`${skillName(skill)} up by ${levels}`} onClick={() => does.raiseSkill(skill, levels)}>
              +{levels}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="A new creature" {...told}>
        <div className="anc-tt__parts">
          <label>
            <span>Class</span>
            <select value={classId} onChange={(event) => setClassId(event.target.value)}>
              <option value="">Any</option>
              {tools.classes.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {BODY_PARTS.map((part) => (
            <label key={part}>
              <span>{PART_NAMES[part]}</span>
              <select value={parts[part] ?? ""} onChange={(event) => setParts({ ...parts, [part]: event.target.value || undefined })}>
                <option value="">Any</option>
                {tools.classes.map(({ id, name }) => {
                  const known = tools.skills.filter((one) => one.part === part && one.className === name);
                  return (
                    known.length > 0 && (
                      <optgroup key={id} label={name}>
                        {known.map((one) => (
                          <option key={one.skillId} value={one.skillId}>
                            {one.name}
                          </option>
                        ))}
                      </optgroup>
                    )
                  );
                })}
              </select>
            </label>
          ))}
        </div>
        <div className="anc-tt__row">
          <Button {...button} variant="primary" onClick={() => does.makeCreature(classId || undefined, parts)}>
            Make it
          </Button>
          <Button {...button} onClick={() => does.surprise(false)}>
            Surprise me
          </Button>
          <Button {...button} onClick={() => does.surprise(true)}>
            Surprise me with a rare one
          </Button>
          <Button {...button} onClick={does.fillTeam}>
            Fill my team
          </Button>
        </div>
        <p className="anc-quiet">You choose from skills you have met. A surprise, also in your team, can bring new ones.</p>
      </Section>

      <Section title="How creatures move" {...told}>
        <MovementChoice />
      </Section>

      {tools.bosses.length > 0 && (
        <Section title="Boss" {...told}>
          {tools.bosses.map(({ region, beaten }, boss) => (
            <div key={boss} className="anc-tt__row">
              {tools.bosses.length > 1 && <b>{region}</b>}
              <Button {...button} onClick={() => does.visitBoss(boss)}>
                Stand next to it
              </Button>
              <Button {...button} onClick={() => does.markBoss(boss, !beaten)}>
                {beaten ? "Mark not beaten" : "Mark beaten"}
              </Button>
            </div>
          ))}
        </Section>
      )}

      <Section title="Time" {...told}>
        <div className="anc-tt__row">
          <Button {...button} onClick={does.endDay}>
            End my day now
          </Button>
          <Button {...button} disabled={sending || tools.clock === null} onClick={does.runOutMyTime}>
            Let my {tools.clock === "draft" ? "pick" : "turn"} run out
          </Button>
        </div>
        <p className="anc-quiet">For a match alone: open the site in a private window, make a second player there, and fill both teams.</p>
      </Section>

      <Section title="Start over" {...told}>
        <ConfirmButton
          size="small"
          variant="danger"
          label="Start over as new"
          question={`Your player and everything they have are deleted. This cannot be undone.${tools.needsCode ? " To come back you need the invite code." : ""}`}
          yes="Yes, start over"
          disabled={sending}
          onConfirm={does.startOver}
        />
      </Section>
    </>
  );
}

/** Joins the tools to the server. */
function TestToolsSheet({ tools, onClose }: { tools: Tools; onClose: () => void }) {
  const me = useQuery(api.players.me);
  const { message, sending, send } = useSending();
  const energy = useMutation(api.testTools.energy);
  const reachLevel = useMutation(api.testTools.reachLevel);
  const raiseSkill = useMutation(api.testTools.raiseSkill);
  const makeCreature = useMutation(api.testTools.makeCreature);
  const surpriseMe = useMutation(api.testTools.surpriseMe);
  const fillTeam = useMutation(api.testTools.fillTeam);
  const visitBoss = useMutation(api.testTools.visitBoss);
  const markBoss = useMutation(api.testTools.markBoss);
  const endDay = useMutation(api.testTools.endDay);
  const runOutMyTime = useMutation(api.testTools.runOutMyTime);
  const startOver = useMutation(api.testTools.startOver);
  if (!me) return null;
  return (
    <Over label="Test tools" className="anc-tt" onClose={onClose}>
      <TestToolsStyles />
      <TestToolsView
        tools={tools}
        me={me}
        sending={sending}
        message={message}
        does={{
          energy: () => send(() => energy({}), `${tools.energy} energy added.`),
          reachLevel: (opens) => send(() => reachLevel({ opens }), "You are at that level."),
          raiseSkill: (lifeSkillId, levels) => send(() => raiseSkill({ lifeSkillId, levels }), `${skillName(lifeSkillId)} went up.`),
          makeCreature: (classId, parts) => send(() => makeCreature({ classId, parts }), "Made. It is in your Collection."),
          surprise: (rare) => send(() => surpriseMe({ rare }), "Something is in your Collection."),
          fillTeam: () => send(() => fillTeam({}), "Your team is full."),
          visitBoss: (boss) => send(() => visitBoss({ boss }), "You stand next to the boss. Open World."),
          markBoss: (boss, beaten) => send(() => markBoss({ boss, beaten }), beaten ? "The boss counts as beaten." : "The boss counts as not beaten."),
          endDay: () => send(() => endDay({}), "Your new day has begun."),
          runOutMyTime: () => send(() => runOutMyTime({}), "Your time ran out."),
          // From the first page on, as somebody who opens the game for the first time.
          startOver: () => send(() => startOver({}).then(() => window.location.reload())),
        }}
      />
    </Over>
  );
}

/** Opens the test tools. It is there only where the server says they work. */
export function TestToolsButton() {
  const tools = useQuery(api.testTools.mine);
  const [open, setOpen] = useState(false);
  if (!tools) return null;
  return (
    <>
      <Button size="small" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        Test tools
      </Button>
      {open && <TestToolsSheet tools={tools} onClose={() => setOpen(false)} />}
    </>
  );
}
