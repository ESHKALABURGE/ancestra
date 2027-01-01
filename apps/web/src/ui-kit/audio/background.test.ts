import { afterEach, beforeEach, expect, test, vi } from "vitest";

// A page that can go out of sight and come back, as on a phone. Each test loads the sound code anew on it.

/** What the phone does with a request to wake the sound: it may also wait for a touch. */
let wakesByItself = true;
const contexts: FakeContext[] = [];
const songs: FakeSong[] = [];

const node = () => {
  const param = () => ({ value: 0, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  return { gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), detune: param(), playbackRate: param(), pan: param(), connect() {}, disconnect() {}, stop() {} };
};
class FakeContext extends EventTarget {
  state = "suspended";
  currentTime = 1;
  sampleRate = 8000;
  destination = {};
  /** How many sounds were started. */
  started = 0;
  constructor() {
    super();
    contexts.push(this);
  }
  become(state: string) {
    if (this.state === state) return;
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
  async resume() {
    if (wakesByItself) this.become("running");
  }
  async suspend() {
    this.become("suspended");
  }
  createGain = node;
  createBiquadFilter = node;
  createDynamicsCompressor = node;
  createStereoPanner = node;
  createOscillator = () => this.source();
  createBufferSource = () => this.source();
  createBuffer = (_: number, length: number, rate: number) => ({ duration: length / rate, getChannelData: () => new Float32Array(length) });
  private source() {
    return { ...node(), start: () => void (this.started += 1) };
  }
}
class FakeSong extends EventTarget {
  src = "";
  loop = false;
  muted = false;
  volume = 1;
  currentTime = 0;
  paused = true;
  constructor() {
    super();
    songs.push(this);
  }
  async play() {
    this.paused = false;
    this.dispatchEvent(new Event("play"));
  }
  pause() {
    this.paused = true;
  }
}

let page: EventTarget & { visibilityState: string };
let view: EventTarget;
const settle = () => new Promise((done) => setTimeout(done, 0));
async function sight(visibilityState: "visible" | "hidden") {
  page.visibilityState = visibilityState;
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
}
async function happens(event: string) {
  view.dispatchEvent(new Event(event));
  await settle();
}
const load = async () => ({ ...(await import("./audioEngine")), ...(await import("./musicPlayer")), ...(await import("./battleAudio")), ...(await import("./soundPlayer")) });
/** The game after the first touch, with a song and the sound of a region. */
async function playing() {
  const game = await load();
  game.setMusicZone("wakeshore");
  game.startAmbientScene("wakeshore");
  await happens("touchend");
  expect([contexts[0]!.state, songs[0]!.paused]).toEqual(["running", false]);
  return game;
}

beforeEach(() => {
  vi.resetModules();
  wakesByItself = true;
  contexts.length = songs.length = 0;
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  view = new EventTarget();
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", view);
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("Audio", FakeSong);
});
afterEach(() => vi.unstubAllGlobals());

test("everything is silent in the background, and goes on where it was when the page is back", async () => {
  const { getMusicState } = await playing();
  songs[0]!.currentTime = 42;
  await sight("hidden");
  expect([contexts[0]!.state, songs[0]!.paused, getMusicState().playing]).toEqual(["suspended", true, false]);
  await sight("visible");
  expect([contexts[0]!.state, songs[0]!.paused, getMusicState().playing]).toEqual(["running", false, true]);
  expect([songs.length, songs[0]!.currentTime, contexts.length]).toEqual([1, 42, 1]);
});

test("a page that is left is silent, and sounds again when the phone shows it from its cache", async () => {
  await playing();
  await happens("pagehide");
  expect([contexts[0]!.state, songs[0]!.paused]).toEqual(["suspended", true]);
  await happens("pageshow");
  expect([contexts[0]!.state, songs[0]!.paused]).toEqual(["running", false]);
});

test("nothing can start in the background: no sound, no new song, and not from the locked phone", async () => {
  const game = await playing();
  await sight("hidden");
  const { started } = contexts[0]!;
  game.playSound("beep", () => new Float32Array(10));
  game.playTurnStart(true);
  game.startAmbientScene("cinderback");
  game.setMusicZone("battle");
  await settle();
  expect([contexts[0]!.state, contexts[0]!.started, songs[0]!.paused]).toEqual(["suspended", started, true]);
  await songs[0]!.play();
  expect(songs[0]!.paused).toBe(true);
  // Back in sight, it is the song and the place the player is at now.
  await sight("visible");
  expect(songs[0]!.paused).toBe(false);
  expect(songs[0]!.src).toContain("battle");
  expect(contexts[0]!.started).toBeGreaterThan(started);
});

test("muted stays muted, whether it was done before or the page comes back again and again", async () => {
  const { ancestraAudio } = await playing();
  ancestraAudio.setMuted(true);
  for (const look of ["hidden", "visible", "hidden", "visible"] as const) await sight(look);
  expect([contexts[0]!.state, songs[0]!.paused]).toEqual(["suspended", true]);
  ancestraAudio.setMuted(false);
  await settle();
  expect([contexts[0]!.state, songs[0]!.paused]).toEqual(["running", false]);
});

test("without a touch nothing starts by itself when the page is back, also when it was opened in the background", async () => {
  page.visibilityState = "hidden";
  const { setMusicZone, getMusicState } = await load();
  setMusicZone("signin");
  await sight("visible");
  await sight("hidden");
  await sight("visible");
  expect([contexts.length, songs.every(({ paused }) => paused), getMusicState().awaitingGesture]).toEqual([0, true, true]);
  await happens("touchend");
  expect(songs[0]!.paused).toBe(false);
});

test("a phone that took the sound away gives it back with the next touch", async () => {
  await playing();
  await sight("hidden");
  wakesByItself = false;
  contexts[0]!.become("interrupted");
  await sight("visible");
  expect(contexts[0]!.state).toBe("interrupted");
  wakesByItself = true;
  await happens("touchend");
  expect(contexts[0]!.state).toBe("running");
  // The same after a phone call, with the page in sight all the time.
  contexts[0]!.become("interrupted");
  await happens("touchend");
  expect(contexts[0]!.state).toBe("running");
});
