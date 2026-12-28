// Where a part goes on a body: measurements of both, and the sums that bring them together (docs/design/art-rig.md §2.3).
//
// Two tables hold every number. `BODY_FIT` says where each body has its eyes, brow, hands, neck and rump, in the pixels
// of its 512 picture. `PART_FIT` says where each part picture has the same thing, in the pixels of its 256 picture.
// Nobody writes down where a part lands on a body: `fitPart` works it out, so a new part needs one line for all bodies,
// and a part without a line still lands well through `DEFAULT_PART_FIT`.
import type { CreatureClassId, CreaturePartSlot } from "./creatureRegistry";

/** A place on a picture, in its own pixels: from the left, from the top. */
export type Point = readonly [x: number, y: number];

const BODY_SIZE = 512;
const PART_SIZE = 256;

/* ---------------------------------------------------------------- the bodies */

interface EyePlace {
  at: Point;
  /** From corner to corner. */
  width: number;
  /** How much of its height an eye keeps, next to the near eye. The far eye is only narrower, so this stays close to 1. */
  tall?: number;
  tilt?: number;
}

/** A band, a tuft or a pair of horns: where it sits, how wide the head is there, and how far the head leans. */
interface HeadPlace {
  at: Point;
  width: number;
  tilt?: number;
}

/** From the forearm to the middle of the hand. A glove follows this line. `width` is how wide the glove must be. */
interface HandPlace {
  arm: Point;
  hand: Point;
  width: number;
}

export interface BodyFit {
  eyes: {
    near: EyePlace;
    /** Left out when the head is turned so far that only one eye shows. */
    far?: EyePlace;
    /** Plain skin of the same body picture, laid over the painted eyes so that they never peek out from under the part. */
    skin?: readonly { from: Point; to: Point; radius: Point }[];
  };
  /** Just above the eyes, where the lower edge of a crown rests. */
  brow: HeadPlace;
  /** The highest point of the skull. */
  top: HeadPlace;
  /** Where two horns grow: the near one on this side of the head, the far one behind it. */
  horns: { near: Point; far: Point };
  neck: HeadPlace;
  /** Between the shoulder blades, for wings and shells. */
  back: HeadPlace;
  hands: { left: HandPlace; right: HandPlace };
  /** Inside the outline, so that the cut end of a tail stays hidden. `width` is the size of a whole tail picture. */
  rump: HeadPlace;
}

export const BODY_FIT: Record<CreatureClassId, BodyFit> = {
  emberoth: {
    eyes: { near: { at: [306, 102], width: 25, tilt: 14 }, skin: [{ from: [317, 115], to: [306, 102], radius: [11, 5.5] }] },
    brow: { at: [303, 92], width: 74, tilt: 10 },
    top: { at: [298, 76], width: 70, tilt: 8 },
    horns: { near: [282, 90], far: [318, 84] },
    neck: { at: [254, 138], width: 220 },
    back: { at: [240, 180], width: 320 },
    hands: {
      left: { arm: [118, 240], hand: [124, 292], width: 62 },
      right: { arm: [352, 246], hand: [400, 294], width: 62 },
    },
    rump: { at: [218, 294], width: 240 },
  },
  gravorn: {
    eyes: {
      near: { at: [281, 72], width: 28 },
      far: { at: [315, 72], width: 18 },
      skin: [
        { from: [292, 85], to: [281, 73], radius: [9, 6] },
        { from: [300, 85], to: [315, 73], radius: [7, 6] },
      ],
    },
    brow: { at: [286, 56], width: 92 },
    top: { at: [282, 25], width: 88 },
    horns: { near: [252, 52], far: [318, 42] },
    neck: { at: [264, 98], width: 310 },
    back: { at: [268, 170], width: 440 },
    hands: {
      left: { arm: [92, 262], hand: [104, 342], width: 92 },
      right: { arm: [420, 262], hand: [432, 340], width: 84 },
    },
    rump: { at: [200, 322], width: 285 },
  },
  briaroth: {
    eyes: {
      near: { at: [274, 155], width: 28 },
      far: { at: [311, 157], width: 18 },
      skin: [
        { from: [286, 171], to: [274, 156], radius: [12, 7] },
        { from: [296, 170], to: [311, 157], radius: [9, 7] },
      ],
    },
    brow: { at: [284, 140], width: 86 },
    top: { at: [278, 116], width: 82 },
    horns: { near: [250, 138], far: [312, 128] },
    neck: { at: [270, 176], width: 256 },
    back: { at: [265, 240], width: 380 },
    hands: {
      left: { arm: [100, 310], hand: [118, 380], width: 82 },
      right: { arm: [398, 310], hand: [398, 380], width: 68 },
    },
    rump: { at: [208, 334], width: 250 },
  },
  thalune: {
    eyes: {
      near: { at: [257, 132], width: 21 },
      far: { at: [281, 133], width: 11 },
      skin: [
        { from: [262, 112], to: [257, 132], radius: [12, 8] },
        { from: [270, 112], to: [281, 132], radius: [6, 7] },
      ],
    },
    brow: { at: [261, 118], width: 58, tilt: 2 },
    top: { at: [260, 96], width: 56 },
    horns: { near: [240, 114], far: [278, 106] },
    neck: { at: [254, 172], width: 128 },
    back: { at: [252, 215], width: 210 },
    hands: {
      left: { arm: [208, 256], hand: [202, 318], width: 38 },
      right: { arm: [300, 254], hand: [313, 316], width: 38 },
    },
    rump: { at: [240, 296], width: 195 },
  },
  zephyrn: {
    eyes: {
      near: { at: [261, 162], width: 22 },
      far: { at: [286, 163], width: 11 },
      skin: [
        { from: [270, 140], to: [261, 162], radius: [11, 9] },
        { from: [270, 140], to: [285, 162], radius: [7, 8] },
      ],
    },
    brow: { at: [265, 147], width: 63, tilt: 3 },
    top: { at: [264, 119], width: 60 },
    horns: { near: [243, 140], far: [284, 131] },
    neck: { at: [258, 192], width: 120 },
    back: { at: [252, 225], width: 205 },
    hands: {
      left: { arm: [198, 262], hand: [180, 311], width: 38 },
      right: { arm: [302, 262], hand: [328, 302], width: 38 },
    },
    rump: { at: [240, 290], width: 185 },
  },
  noctharn: {
    eyes: {
      near: { at: [259, 65], width: 20 },
      far: { at: [279, 66], width: 10 },
      skin: [
        { from: [264, 50], to: [259, 65], radius: [11, 6] },
        { from: [266, 48], to: [279, 66], radius: [6, 6] },
      ],
    },
    brow: { at: [262, 53], width: 52, tilt: 2 },
    top: { at: [260, 29], width: 50 },
    horns: { near: [243, 48], far: [277, 40] },
    neck: { at: [254, 108], width: 132 },
    back: { at: [252, 150], width: 215 },
    hands: {
      left: { arm: [199, 236], hand: [208, 297], width: 38 },
      right: { arm: [303, 232], hand: [314, 292], width: 38 },
    },
    rump: { at: [250, 262], width: 195 },
  },
  wanderyn: {
    eyes: {
      near: { at: [255, 235], width: 38 },
      far: { at: [306, 235], width: 21 },
      skin: [
        { from: [248, 258], to: [255, 228], radius: [16, 9] },
        { from: [248, 258], to: [255, 240], radius: [16, 9] },
        { from: [248, 258], to: [254, 234], radius: [17, 9] },
        { from: [248, 258], to: [306, 228], radius: [9, 9] },
        { from: [248, 258], to: [306, 240], radius: [9, 9] },
        { from: [248, 258], to: [306, 234], radius: [10, 9] },
      ],
    },
    brow: { at: [264, 212], width: 108 },
    top: { at: [264, 178], width: 100 },
    horns: { near: [230, 200], far: [294, 192] },
    neck: { at: [254, 284], width: 146 },
    back: { at: [250, 330], width: 230 },
    hands: {
      left: { arm: [176, 340], hand: [183, 386], width: 44 },
      right: { arm: [318, 348], hand: [334, 384], width: 40 },
    },
    rump: { at: [212, 404], width: 175 },
  },
};

/* ---------------------------------------------------------------- the pictures */

/** The part of a picture that goes behind the head: everything on one side of a line drawn from left to right. */
interface Behind {
  line: readonly Point[];
  side: "above" | "below";
}

interface CrownFit {
  /** `brow`: a band whose lower edge rests above the eyes. `top`: something that stands on the skull. */
  on: "brow" | "top";
  /** The point of the picture that lands there. */
  at: Point;
  /** How wide a head this picture is painted for. */
  head: number;
  tilt?: number;
  /** The picture looks to the left and is turned round, so that it looks the way the body does. */
  turn?: boolean;
  behind?: Behind | "all";
}

/** Two loose horns: each half goes to its own root, the far one behind the head. Without `far` it is one thing at the temple. */
interface HornsFit {
  on: "horns";
  near: Point;
  far?: Point;
  head: number;
  turn?: boolean;
  /** Where the picture is cut in two, at the top and at the bottom. The middle, when left out. */
  split?: Point;
}

export interface EyesFit {
  /** The middle of the eye on the left of the picture. The other eye is its mirror image. */
  eye: Point;
  /** From corner to corner. */
  width: number;
  /** Where the picture is cut in two. The middle, when left out: a piece between the eyes goes along with the near one. */
  split?: number;
  /** Where it is cut on a head that shows one eye only. */
  alone?: number;
  /** Stone, leaves or a mask lie over much of the face: squeezed into a blink it would look broken. */
  mask?: true;
}

export interface ArmsFit {
  /** The left hand picture. The right one is its mirror image. */
  arm: Point;
  hand: Point;
  width: number;
}

interface MantleFit {
  on: "neck" | "back";
  at: Point;
  width: number;
  /** For something worn round the neck: what stays behind it. The rest goes over the chest. Without it, all is behind the body. */
  behind?: Behind;
}

interface TailFit {
  root: Point;
  tilt?: number;
  size?: number;
}

interface FitBySlot {
  crown: CrownFit | HornsFit;
  eyes: EyesFit;
  arms: ArmsFit;
  mantle: MantleFit;
  tail: TailFit;
}

/** For a part nobody has measured yet: a picture painted in the usual place of its slot. */
export const DEFAULT_PART_FIT: FitBySlot = {
  crown: { on: "brow", at: [128, 190], head: 160 },
  eyes: { eye: [73, 138], width: 68 },
  arms: { arm: [128, 62], hand: [128, 178], width: 100 },
  mantle: { on: "neck", at: [128, 60], width: 150 },
  tail: { root: [222, 122] },
};

export const PART_FIT: { [Slot in CreaturePartSlot]: Record<string, FitBySlot[Slot]> } = {
  crown: {
    "spark-tuft": { on: "brow", at: [126, 214], head: 158 },
    "ember-circlet": { on: "brow", at: [128, 134], head: 190, tilt: -16, turn: true, behind: { side: "below", line: [[20, 186], [36, 184], [46, 170], [62, 158], [90, 143], [128, 131], [170, 121], [205, 118], [220, 118], [232, 124], [240, 128]] } },
    "flame-crest": { on: "brow", at: [120, 172], head: 170, turn: true },
    "furnace-horns": { on: "horns", near: [86, 198], far: [170, 198], head: 150 },
    "sunfire-halo": { on: "top", at: [128, 118], head: 90, behind: "all" },
    "pebble-ring": { on: "brow", at: [128, 111], head: 182, behind: { side: "below", line: [[10, 158], [36, 157], [40, 141], [44, 130], [58, 123], [68, 116], [78, 113], [116, 111], [146, 110], [182, 118], [198, 124], [212, 128], [217, 140], [219, 154], [246, 157]] } },
    "slate-visor": { on: "brow", at: [119, 161], head: 166 },
    "boulder-brow": { on: "brow", at: [128, 160], head: 190, behind: { side: "below", line: [[10, 170], [40, 160], [70, 160], [128, 161], [160, 153], [205, 166], [246, 160]] } },
    "cliff-horns": { on: "brow", at: [128, 176], head: 172, behind: { side: "below", line: [[30, 188], [44, 184], [70, 175], [108, 172], [118, 184], [128, 190], [139, 184], [147, 174], [186, 175], [212, 184], [226, 188]] } },
    "mountain-crown": { on: "brow", at: [128, 188], head: 188, behind: { side: "below", line: [[20, 203], [33, 199], [60, 191], [108, 187], [118, 196], [128, 203], [138, 196], [150, 187], [196, 191], [223, 199], [236, 203]] } },
    "dew-drops": { on: "brow", at: [128, 146], head: 184, behind: { side: "below", line: [[10, 160], [246, 160]] } },
    "stream-fins": { on: "top", at: [94, 140], head: 124, turn: true, behind: { side: "below", line: [[10, 210], [41, 210], [39, 180], [40, 160], [48, 146], [60, 141], [78, 140], [98, 144], [116, 152], [132, 167], [144, 187], [150, 216], [246, 216]] } },
    "river-crest": { on: "brow", at: [126, 160], head: 168, behind: { side: "below", line: [[10, 250], [180, 250], [194, 168], [246, 168]] } },
    "tide-crown": { on: "brow", at: [128, 174], head: 168, behind: { side: "below", line: [[30, 190], [44, 186], [58, 178], [85, 172], [118, 170], [128, 180], [138, 170], [170, 172], [198, 178], [212, 186], [226, 190]] } },
    "ocean-halo": { on: "brow", at: [128, 178], head: 176, behind: { side: "below", line: [[30, 196], [42, 192], [55, 186], [85, 179], [128, 176], [170, 179], [202, 186], [214, 192], [226, 196]] } },
    "breath-plume": { on: "horns", near: [50, 200], head: 150 },
    "breeze-feathers": { on: "brow", at: [70, 200], head: 146, turn: true },
    "gust-crest": { on: "brow", at: [88, 195], head: 138, turn: true },
    "gale-horns": { on: "horns", near: [140, 200], far: [60, 188], split: [118, 90], head: 148, turn: true },
    "storm-crown": { on: "brow", at: [106, 165], head: 104, turn: true, behind: { side: "below", line: [[10, 160], [60, 156], [73, 150], [83, 161], [92, 173], [96, 250], [246, 250]] } },
    "dusk-ears": { on: "top", at: [128, 138], head: 140 },
    "shadow-horns": { on: "brow", at: [128, 190], head: 148 },
    "midnight-plume": { on: "brow", at: [95, 199], head: 144, turn: true },
    "venom-crest": { on: "brow", at: [120, 150], head: 140, turn: true, behind: { side: "below", line: [[10, 148], [48, 148], [64, 140], [112, 250], [246, 250]] } },
    "eclipse-crown": { on: "brow", at: [128, 176], head: 180 },
    "seed-cap": { on: "brow", at: [128, 180], head: 176, behind: { side: "below", line: [[14, 206], [40, 204], [44, 196], [60, 187], [90, 181], [128, 179], [166, 181], [196, 187], [212, 196], [216, 204], [242, 206]] } },
    "sprout-leaves": { on: "top", at: [128, 186], head: 140 },
    "vine-crown": { on: "brow", at: [128, 105], head: 168, behind: { side: "below", line: [[10, 150], [40, 148], [52, 130], [60, 118], [80, 110], [110, 104], [150, 105], [180, 110], [198, 118], [204, 130], [214, 148], [246, 150]] } },
    "bramble-horns": { on: "horns", near: [92, 188], far: [164, 188], head: 144 },
    "elderwood-antlers": { on: "horns", near: [106, 182], far: [150, 182], head: 128 },
  },
  eyes: {
    "spark-glance": { eye: [70, 126], width: 70 },
    "ember-gaze": { eye: [68, 146], width: 72 },
    "burning-stare": { eye: [82, 153], width: 56 },
    "furnace-glare": { eye: [74, 150], width: 66, mask: true },
    "eyes-of-the-sun": { eye: [80, 160], width: 62, split: 150, alone: 104, mask: true },
    "pebble-gaze": { eye: [66, 141], width: 66 },
    "slate-stare": { eye: [73, 139], width: 64 },
    "boulder-stare": { eye: [76, 139], width: 62, mask: true },
    "cliff-glare": { eye: [72, 140], width: 60, mask: true },
    "mountain-gaze": { eye: [77, 143], width: 62, mask: true },
    "dew-eyes": { eye: [68, 132], width: 66 },
    "stream-gaze": { eye: [74, 140], width: 66 },
    "river-stare": { eye: [76, 138], width: 62 },
    "tide-gaze": { eye: [78, 141], width: 62, mask: true },
    "ocean-eyes": { eye: [78, 143], width: 62, mask: true },
    "breath-gaze": { eye: [70, 119], width: 66 },
    "breeze-eyes": { eye: [78, 150], width: 62 },
    "gust-glare": { eye: [80, 140], width: 58 },
    "gale-stare": { eye: [78, 148], width: 62 },
    "storm-gaze": { eye: [81, 152], width: 60, mask: true },
    "dusk-gaze": { eye: [68, 140], width: 74 },
    "shadow-stare": { eye: [76, 137], width: 62, mask: true },
    "midnight-gaze": { eye: [72, 116], width: 68 },
    "venom-glare": { eye: [78, 119], width: 64, mask: true },
    "eclipse-eyes": { eye: [74, 135], width: 68, mask: true },
    "seed-eyes": { eye: [70, 117], width: 72 },
    "sprout-gaze": { eye: [80, 161], width: 64 },
    "vine-stare": { eye: [82, 139], width: 62, mask: true },
    "bramble-glare": { eye: [76, 144], width: 60 },
    "elderwood-gaze": { eye: [78, 147], width: 56, split: 150, alone: 112, mask: true },
  },
  arms: {
    "fiery-fists": { arm: [132, 60], hand: [134, 180], width: 96 },
    "ember-claws": { arm: [130, 60], hand: [122, 176], width: 88 },
    "flame-whip": { arm: [150, 40], hand: [118, 140], width: 76 },
    "furnace-hammers": { arm: [124, 60], hand: [126, 180], width: 104 },
    "sunforged-blades": { arm: [114, 56], hand: [150, 146], width: 80 },
    "pebble-knuckles": { arm: [116, 196], hand: [126, 90], width: 120 },
    "slate-blades": { arm: [120, 200], hand: [120, 100], width: 90 },
    "boulder-fists": { arm: [116, 190], hand: [126, 82], width: 116 },
    "cliff-breakers": { arm: [120, 190], hand: [126, 84], width: 110 },
    "mountain-hammers": { arm: [122, 190], hand: [126, 78], width: 110 },
    "dew-ribbons": { arm: [134, 60], hand: [138, 150], width: 86 },
    "stream-darts": { arm: [130, 60], hand: [162, 240], width: 94 },
    "river-lash": { arm: [130, 50], hand: [150, 176], width: 84 },
    "tide-crushers": { arm: [138, 60], hand: [136, 190], width: 84 },
    "ocean-hands": { arm: [128, 66], hand: [136, 186], width: 76 },
    "breath-fins": { arm: [150, 60], hand: [150, 186], width: 80 },
    "breeze-blades": { arm: [142, 70], hand: [148, 186], width: 76 },
    "gust-slicers": { arm: [142, 76], hand: [148, 190], width: 76 },
    "gale-scythes": { arm: [146, 56], hand: [152, 180], width: 80 },
    "storm-talons": { arm: [138, 70], hand: [142, 190], width: 78 },
    "dusk-claws": { arm: [122, 48], hand: [122, 172], width: 76 },
    "shadow-needles": { arm: [118, 50], hand: [130, 156], width: 70 },
    "midnight-blades": { arm: [138, 60], hand: [142, 172], width: 74 },
    "venom-claws": { arm: [122, 60], hand: [126, 176], width: 72 },
    "eclipse-scythes": { arm: [146, 56], hand: [146, 178], width: 84 },
    "seed-slingers": { arm: [122, 206], hand: [128, 90], width: 90 },
    "sprout-fists": { arm: [128, 80], hand: [130, 186], width: 86 },
    "vine-snares": { arm: [128, 76], hand: [136, 184], width: 76 },
    "bramble-grips": { arm: [128, 66], hand: [130, 184], width: 80 },
    "elderwood-roots": { arm: [130, 66], hand: [130, 184], width: 80 },
  },
  mantle: {
    "smoke-cloak": { on: "neck", at: [126, 72], width: 146 },
    "ash-coat": { on: "neck", at: [130, 70], width: 138 },
    "flame-cape": { on: "neck", at: [128, 70], width: 146 },
    "furnace-shell": { on: "neck", at: [127, 72], width: 145 },
    "sunrise-wings": { on: "back", at: [128, 128], width: 212 },
    "pebble-coat": { on: "neck", at: [142, 92], width: 150 },
    "slate-plates": { on: "neck", at: [146, 92], width: 150 },
    "boulder-shell": { on: "back", at: [130, 116], width: 190 },
    "cliff-wall": { on: "back", at: [130, 124], width: 205 },
    "mountain-back": { on: "back", at: [134, 130], width: 212 },
    "dew-veil": { on: "neck", at: [128, 46], width: 150 },
    "stream-cloak": { on: "neck", at: [128, 48], width: 150 },
    "river-robe": { on: "neck", at: [128, 46], width: 150 },
    "tide-shell": { on: "neck", at: [128, 50], width: 142 },
    "ocean-mantle": { on: "neck", at: [128, 66], width: 150 },
    "breath-wisps": { on: "neck", at: [130, 78], width: 145 },
    "breeze-scarf": { on: "neck", at: [129, 66], width: 186, behind: { side: "above", line: [[10, 48], [78, 46], [90, 50], [95, 60], [105, 72], [128, 84], [148, 76], [162, 62], [167, 52], [180, 46], [246, 48]] } },
    "gust-wings": { on: "back", at: [128, 148], width: 212 },
    "gale-cloak": { on: "neck", at: [150, 50], width: 150 },
    "storm-wings": { on: "back", at: [128, 140], width: 212 },
    "dusk-cloak": { on: "neck", at: [128, 48], width: 150 },
    "shadow-shroud": { on: "neck", at: [132, 54], width: 145 },
    "midnight-cape": { on: "neck", at: [128, 62], width: 150 },
    "venom-shawl": { on: "neck", at: [128, 58], width: 145 },
    "eclipse-veil": { on: "neck", at: [128, 76], width: 146 },
    "seed-husk": { on: "neck", at: [128, 76], width: 150 },
    "sprout-cloak": { on: "neck", at: [128, 74], width: 142 },
    "vine-drape": { on: "neck", at: [128, 82], width: 148 },
    "bramble-coat": { on: "neck", at: [128, 80], width: 150 },
    "elderwood-bark": { on: "neck", at: [128, 80], width: 150 },
  },
  tail: {
    "spark-trail": { root: [224, 116] },
    "ember-lash": { root: [224, 110] },
    "comet-tail": { root: [222, 108] },
    "furnace-flail": { root: [220, 112] },
    sunstreak: { root: [220, 112] },
    "pebble-rattle": { root: [220, 102] },
    "slate-tail": { root: [222, 110] },
    "boulder-flail": { root: [222, 86] },
    "cliff-sweeper": { root: [218, 100] },
    "mountain-quake": { root: [220, 122] },
    "dew-trail": { root: [218, 96] },
    "stream-tail": { root: [220, 98] },
    "river-bend": { root: [220, 98] },
    "tide-tail": { root: [220, 98] },
    "ocean-swell": { root: [220, 94] },
    "breath-ribbon": { root: [226, 137] },
    "breeze-streamer": { root: [225, 131] },
    "gust-tail": { root: [225, 150] },
    "gale-whirl": { root: [226, 144] },
    "storm-spiral": { root: [225, 133] },
    "dusk-tail": { root: [222, 122] },
    "shadow-trail": { root: [220, 126] },
    "midnight-lash": { root: [222, 122] },
    "venom-barb": { root: [220, 148] },
    "eclipse-tail": { root: [218, 108] },
    "seed-rattle": { root: [222, 136] },
    "sprout-tail": { root: [222, 138] },
    "vine-tail": { root: [222, 124] },
    "bramble-tail": { root: [222, 134] },
    "elderwood-tail": { root: [222, 146] },
  },
};

/** The highest painted point of every crown, in the pixels of its 256 picture. */
export const CROWN_TOP: Record<string, Point> = {
  "spark-tuft": [157, 21],
  "ember-circlet": [158, 59],
  "flame-crest": [219, 40],
  "furnace-horns": [54, 34],
  "sunfire-halo": [135, 35],
  "pebble-ring": [127, 67],
  "slate-visor": [127, 52],
  "boulder-brow": [136, 59],
  "cliff-horns": [61, 48],
  "mountain-crown": [129, 33],
  "dew-drops": [127, 59],
  "stream-fins": [86, 41],
  "river-crest": [163, 21],
  "tide-crown": [126, 47],
  "ocean-halo": [123, 35],
  "breath-plume": [157, 21],
  "breeze-feathers": [80, 36],
  "gust-crest": [135, 31],
  "gale-horns": [91, 38],
  "storm-crown": [127, 30],
  "dusk-ears": [35, 42],
  "shadow-horns": [76, 38],
  "midnight-plume": [171, 29],
  "venom-crest": [147, 23],
  "eclipse-crown": [99, 59],
  "seed-cap": [189, 32],
  "sprout-leaves": [233, 57],
  "vine-crown": [93, 69],
  "bramble-horns": [45, 52],
  "elderwood-antlers": [76, 63],
};
/** For a crown nobody has measured yet. */
const USUAL_CROWN_TOP: Point = [PART_SIZE / 2, 24];

/** How high a body with this crown stands, as a share of the height of its picture. A tall crown goes past 1. */
export function crownReach(body: BodyFit, picture: string): number {
  const [x, y] = Object.hasOwn(CROWN_TOP, picture) ? CROWN_TOP[picture] : USUAL_CROWN_TOP;
  const tops = fitPart(body, "crown", picture).map((piece) => {
    const angle = ((piece.rotate ?? 0) * Math.PI) / 180;
    const dx = (x / PART_SIZE - 0.5) * piece.width * (piece.flip ? -1 : 1);
    const dy = (y / PART_SIZE - 0.5) * piece.height;
    return piece.y + piece.height / 2 + dx * Math.sin(angle) + dy * Math.cos(angle);
  });
  return 1 - Math.min(body.top.at[1], ...tops) / BODY_SIZE;
}

/** The measurements of a part picture, by the name of its file, or the usual ones for a picture that is not listed. */
export function partFit<Slot extends CreaturePartSlot>(slot: Slot, picture: string): FitBySlot[Slot] {
  const fits: Record<string, FitBySlot[Slot]> = PART_FIT[slot];
  return Object.hasOwn(fits, picture) ? fits[picture] : DEFAULT_PART_FIT[slot];
}

/* ---------------------------------------------------------------- bringing them together */

/** One drawn piece of a part, in the pixels of the 512 body picture and for a body that looks to the right. */
export interface Piece {
  /** Which half of the picture this is, when it is drawn in two. */
  half?: "near" | "far" | "front" | "behind" | "left" | "right" | "skin" | "over";
  x: number;
  y: number;
  width: number;
  height: number;
  /** Clockwise, in degrees, round the middle of the piece. */
  rotate?: number;
  /** The picture is mirrored before it is turned. */
  flip?: boolean;
  /** What is kept of the picture, as a CSS `clip-path`. */
  clip?: string;
}

/** Lays a picture down so that its point `from` lands on `to`. */
function lay(size: number, from: Point, to: Point, scaleX: number, scaleY: number, rotate = 0, flip = false): Piece {
  const angle = (rotate * Math.PI) / 180;
  const dx = (from[0] - size / 2) * scaleX * (flip ? -1 : 1);
  const dy = (from[1] - size / 2) * scaleY;
  const width = size * scaleX;
  const height = size * scaleY;
  return {
    x: to[0] - (dx * Math.cos(angle) - dy * Math.sin(angle)) - width / 2,
    y: to[1] - (dx * Math.sin(angle) + dy * Math.cos(angle)) - height / 2,
    width,
    height,
    ...(rotate ? { rotate } : {}),
    ...(flip ? { flip } : {}),
  };
}

/** Room round the picture that a clip must not cut, for the glow of an EX part. In percent. */
const ROOM = 25;
const polygon = (points: readonly Point[], size = PART_SIZE): string =>
  `polygon(${points.map(([x, y]) => `${Math.round((x / size) * 10000) / 100}% ${Math.round((y / size) * 10000) / 100}%`).join(", ")})`;
const FAR_OUT = (PART_SIZE * ROOM) / 100;
const LOW = -FAR_OUT;
const HIGH = PART_SIZE + FAR_OUT;

const leftOf = (top: number, bottom = top): string => polygon([[LOW, LOW], [top, LOW], [top, 0], [bottom, PART_SIZE], [bottom, HIGH], [LOW, HIGH]]);
const rightOf = (top: number, bottom = top): string => polygon([[HIGH, LOW], [top, LOW], [top, 0], [bottom, PART_SIZE], [bottom, HIGH], [HIGH, HIGH]]);

/** What stays in front: the picture without what goes behind the head or the neck. */
function inFront({ line, side }: Behind): string {
  const edge = side === "below" ? LOW : HIGH;
  return polygon([[LOW, edge], [LOW, line[0][1]], ...line, [HIGH, line[line.length - 1][1]], [HIGH, edge]]);
}

function fitEyes({ eyes }: BodyFit, { eye, width, split = PART_SIZE / 2, alone = split }: EyesFit): Piece[] {
  const { near, far, skin = [] } = eyes;
  const scale = near.width / width;
  const pieces: Piece[] = skin.map(({ from, to, radius }) => {
    const round = Array.from({ length: 24 }, (_, i): Point => {
      const angle = (i / 24) * 2 * Math.PI;
      return [from[0] + Math.cos(angle) * radius[0], from[1] + Math.sin(angle) * radius[1]];
    });
    return { half: "skin", x: to[0] - from[0], y: to[1] - from[1], width: BODY_SIZE, height: BODY_SIZE, clip: polygon(round, BODY_SIZE) };
  });
  if (far) {
    const mirrored: Point = [PART_SIZE - eye[0], eye[1]];
    pieces.push({ ...lay(PART_SIZE, mirrored, far.at, far.width / width, scale * (far.tall ?? 1), far.tilt), half: "far", clip: rightOf(split) });
  }
  pieces.push({ ...lay(PART_SIZE, eye, near.at, scale, scale, near.tilt), half: "near", clip: leftOf(far ? split : alone) });
  return pieces;
}

function fitCrown(body: BodyFit, fit: CrownFit | HornsFit): Piece[] {
  if (fit.on === "horns") {
    const { near, far, head, turn, split = [PART_SIZE / 2, PART_SIZE / 2] } = fit;
    const scale = body.brow.width / head;
    const nearHorn = lay(PART_SIZE, near, body.horns.near, scale, scale, body.brow.tilt, turn);
    if (!far) return [nearHorn];
    // On a turned picture the near horn is the one on the right.
    const [nearClip, farClip] = turn ? [rightOf(...split), leftOf(...split)] : [leftOf(...split), rightOf(...split)];
    return [
      { ...lay(PART_SIZE, far, body.horns.far, scale, scale, body.brow.tilt, turn), half: "behind", clip: farClip },
      { ...nearHorn, half: "front", clip: nearClip },
    ];
  }
  const place = body[fit.on];
  const scale = place.width / fit.head;
  const tilt = (place.tilt ?? 0) - (fit.tilt ?? 0) * (fit.turn ? -1 : 1);
  const whole = lay(PART_SIZE, fit.at, place.at, scale, scale, tilt, fit.turn);
  if (!fit.behind) return [whole];
  if (fit.behind === "all") return [{ ...whole, half: "behind" }];
  return [
    { ...whole, half: "behind" },
    { ...whole, half: "front", clip: inFront(fit.behind) },
  ];
}

const direction = (from: Point, to: Point): number => (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
/** Between -180 and 180. */
const turned = (degrees: number): number => ((((degrees + 180) % 360) + 360) % 360) - 180;

function fitHand(place: HandPlace, fit: ArmsFit, side: "left" | "right"): Piece {
  const mirror = ([x, y]: Point): Point => (side === "right" ? [PART_SIZE - x, y] : [x, y]);
  // A fist painted upwards is turned upside down and mirrored, so that its thumb stays on the inside.
  const flip = fit.hand[1] < fit.arm[1];
  const seen = ([x, y]: Point): Point => (flip ? [PART_SIZE - x, y] : [x, y]);
  const scale = place.width / fit.width;
  const rotate = turned(direction(place.arm, place.hand) - direction(seen(mirror(fit.arm)), seen(mirror(fit.hand))));
  return { ...lay(PART_SIZE, mirror(fit.hand), place.hand, scale, scale, rotate, flip), half: side };
}

/** Every piece of a part on a body, from the back to the front. */
export function fitPart(body: BodyFit, slot: CreaturePartSlot, picture: string): Piece[] {
  switch (slot) {
    case "eyes":
      return fitEyes(body, partFit("eyes", picture));
    case "crown":
      return fitCrown(body, partFit("crown", picture));
    case "arms": {
      const fit = partFit("arms", picture);
      return [fitHand(body.hands.left, fit, "left"), fitHand(body.hands.right, fit, "right")];
    }
    case "mantle": {
      const fit = partFit("mantle", picture);
      const place = body[fit.on];
      const scale = place.width / fit.width;
      const whole = lay(PART_SIZE, fit.at, place.at, scale, scale, place.tilt);
      return fit.behind ? [whole, { ...whole, half: "over", clip: inFront(fit.behind) }] : [whole];
    }
    case "tail": {
      const fit = partFit("tail", picture);
      const scale = (body.rump.width / PART_SIZE) * (fit.size ?? 1);
      return [lay(PART_SIZE, fit.root, body.rump.at, scale, scale, (body.rump.tilt ?? 0) + (fit.tilt ?? 0))];
    }
  }
}
