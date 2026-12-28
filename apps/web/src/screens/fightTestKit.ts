// Reads the markup of a fight the way a screen reader does: a button is what its label says, pictures and anything
// hidden from a reader are skipped, and so is everything that is not on the page (`hidden`).
const VOID = new Set(["img", "input", "br", "hr", "path", "circle", "rect", "use", "stop"]);
const plain = (text: string) => text.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export interface HeardButton {
  label: string;
  disabled: boolean;
}

function walk(html: string): { text: string; buttons: HeardButton[] } {
  const clean = html.replace(/<!--.*?-->/g, "").replace(/<(style|svg|canvas)\b[\s\S]*?<\/\1>/g, "");
  let text = "";
  /** The open tags, each with whether what is inside it is heard. */
  const open: { tag: string; heard: boolean; button?: HeardButton; from: number }[] = [];
  const buttons: HeardButton[] = [];
  for (const [, tag, words] of clean.matchAll(/(<[^>]+>)|([^<]+)/g)) {
    const heard = open.at(-1)?.heard ?? true;
    if (words !== undefined) {
      if (heard) text += words;
      continue;
    }
    if (tag.startsWith("</")) {
      const closed = open.pop();
      if (closed?.button) closed.button.label ||= text.slice(closed.from).replace(/\s+/g, " ").trim();
      text += " ";
      continue;
    }
    const name = /^<([\w-]+)/.exec(tag)![1];
    text += " ";
    if (VOID.has(name) || tag.endsWith("/>")) continue;
    const label = /\saria-label="([^"]*)"/.exec(tag)?.[1];
    const inside = heard && !/\saria-hidden="true"/.test(tag) && !/\shidden=""/.test(tag);
    if (name === "button" && inside) {
      const button = { label: plain(label ?? ""), disabled: /\sdisabled=""/.test(tag) };
      buttons.push(button);
      if (label) text += label;
      open.push({ tag: name, heard: !label, button, from: text.length });
    } else open.push({ tag: name, heard: inside, from: text.length });
  }
  return { text: plain(text).replace(/\s+/g, " ").trim(), buttons: buttons.map(({ label, disabled }) => ({ label: plain(label), disabled })) };
}

export const heard = (html: string) => walk(html).text;
export const heardButtons = (html: string) => walk(html).buttons;
