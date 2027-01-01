import { useState } from "react";
import type { PatchNote, PatchNoteKind } from "../../../../packages/contracts/src/index.ts";
import { Button, type ButtonProps, picture } from "../ui-kit";
import { Chevron } from "../ui-kit/Chevron";
import { useUntoldEndings } from "./EndedFights";
import { Over } from "./Over";
import { NEWS, releaseDate, seenNews, type News } from "./patchNotes";
import { SkillPicture } from "./SkillPicture";
import { WhatsNewStyles } from "./whatsNewStyles";

/** The large picture of a release that names none, and of what is coming. */
const ISLAND = "/assets/ui/hero-shrine.png";
const KIND_WORDS: Record<PatchNoteKind, string> = { new: "New", better: "Better", balance: "Balance", fixed: "Fixed" };

/** A picture of a note. It says nothing: the words stand next to it. */
function Picture({ of }: { of: string }) {
  return of.startsWith("skill/") ? <SkillPicture id={of.slice("skill/".length)} /> : <img src={picture(of)} alt="" draggable={false} />;
}

const Kind = ({ kind }: Pick<PatchNote, "kind">) => (
  <b className="anc-wn-kind" data-kind={kind}>
    {KIND_WORDS[kind]}
  </b>
);

/** A note with a picture of its own is a card. One without is a line in the list below the cards. */
function Notes({ notes }: { notes: readonly PatchNote[] }) {
  const lines = notes.filter((note) => !note.picture);
  return (
    <>
      <ul className="anc-wn__notes">
        {notes.map(
          ({ kind, title, text, picture: of }) =>
            of && (
              <li key={title} className="anc-wn-note">
                <span className="anc-wn-note__pic">
                  <span>
                    <Picture of={of} />
                  </span>
                  <Kind kind={kind} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ),
        )}
      </ul>
      {lines.length > 0 && (
        <ul className="anc-wn__lines">
          {lines.map(({ kind, title, text }) => (
            <li key={title}>
              <Kind kind={kind} />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** What changed: the newest release large, its notes with a picture first, and the earlier ones in a list. */
export function WhatsNewSheet({ news, onClose }: { news: News; onClose: () => void }) {
  const { coming, releases } = news;
  const isComing = coming.length > 0;
  const [newest, ...before] = releases;
  const earlier = isComing ? releases : before;
  const plain = newest?.title === `Version ${newest?.version}`;
  return (
    <Over label="What's new" className="anc-wn" onClose={onClose}>
      <WhatsNewStyles />
      <div className="anc-wn__top">
        <Picture of={(isComing ? undefined : newest?.picture) ?? ISLAND} />
      </div>
      <header>
        <h2>{isComing ? "Coming in the next version" : (newest?.title ?? "What's new")}</h2>
        <p className="anc-quiet">
          {isComing ? "You can already try it here, on the test site." : newest && `${plain ? "" : `Version ${newest.version}, `}${releaseDate(newest.date)}`}
        </p>
      </header>
      <Notes notes={isComing ? coming : (newest?.notes ?? [])} />
      {earlier.length > 0 && (
        <section className="anc-wn__earlier">
          <h3 className="anc-orn">Earlier versions</h3>
          {earlier.map(({ version, title, date, notes }) => (
            <details key={version}>
              <summary>
                <b>{version}</b>
                <span>{title}</span>
                <time dateTime={date}>{releaseDate(date)}</time>
                <Chevron to="right" />
              </summary>
              <ul>
                {notes.map((note) => (
                  <li key={note.title}>
                    <b>{note.title}.</b> {note.text}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
      )}
      <Button variant="primary" className="anc-wn__done" onClick={onClose}>
        Got it
      </Button>
    </Over>
  );
}

/**
 * Opens the news by itself, once after an update. `quiet` is false in a fight, a draft or a match, and on the pages
 * where one starts: then it waits. It also lets a fight that ended without the player speak first.
 */
export function WhatsNewOnce({ quiet, news = NEWS }: { quiet: boolean; news?: News }) {
  const seen = seenNews.useIds();
  const endings = useUntoldEndings();
  if (!quiet || !endings || endings.length > 0 || news.marks.every((mark) => seen.includes(mark))) return null;
  return <WhatsNewSheet news={news} onClose={() => seenNews.addMany(news.marks)} />;
}

/** The button that opens the news again. */
export function WhatsNewButton(props: Pick<ButtonProps, "variant" | "className">) {
  const [open, setOpen] = useState(false);
  const close = () => {
    seenNews.addMany(NEWS.marks);
    setOpen(false);
  };
  return (
    <>
      <Button size="small" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} {...props}>
        What&apos;s new
      </Button>
      {open && <WhatsNewSheet news={NEWS} onClose={close} />}
    </>
  );
}
