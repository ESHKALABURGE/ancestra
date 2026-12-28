// Where each painted body bends, and how it carries itself (docs/design/art-rig.md §4).
//
// A body is one picture. To move like a paper puppet it is shown in four pieces that are cut out of that same picture:
// the trunk, the head and the two arms. Nothing is redrawn: a piece is the whole picture with a `clip-path`. All places
// are in the pixels of the 512 picture, like in creatureFit.ts, for a body that looks to the right.
import type { Point } from "../creatureFit";
import type { CreatureClassId } from "../creatureRegistry";

/** One piece that turns. */
export interface Joint {
  /** The pin it turns round: the shoulder, or the neck. */
  pin: Point;
  /** What belongs to the piece. The line goes through the limb at the pin, and round the rest through empty paper. */
  cut: readonly Point[];
  /** A round end at the pin, half as wide as the limb. The trunk and the piece both keep it, so that turning never opens a gap. */
  round?: number;
  /** What the trunk loses, when that is not the same as the cut. */
  gone?: readonly Point[];
  /** A round spot of the painted head that stays on the trunk, so that nobody looks through under a chin that is lifted. */
  behind?: { at: Point; round: number };
}

export interface BodyJoints {
  /** Where it stands, or where a floating body hangs over the ground. It is squeezed, stretched and leaned from here. */
  feet: Point;
  head: Joint;
  armLeft: Joint;
  armRight: Joint;
}

export const BODY_JOINTS: Record<CreatureClassId, BodyJoints> = {
  gravorn: {
    feet: [262, 478],
    head: {
      pin: [280, 104],
      cut: [[215, 0], [232, 45], [236, 64], [230, 70], [229, 84], [234, 98], [248, 110], [262, 119], [280, 123.5], [308, 123], [324, 119], [327, 108], [326, 95], [327, 84], [331, 70], [332, 55], [345, 0]],
      gone: [[215, 0], [232, 45], [237, 62], [239, 78], [246, 84], [245, 98], [252, 110], [262, 119], [280, 123.5], [308, 123], [324, 119], [327, 108], [326, 95], [327, 84], [331, 70], [332, 55], [345, 0]],
      behind: { at: [284, 92], round: 28 },
    },
    armLeft: {
      pin: [140, 120],
      round: 44,
      cut: [[20, 50], [170, 50], [179, 78], [191, 98], [196, 132], [181, 161], [166, 172], [167, 190], [162, 204], [157, 217], [153, 235], [157, 330], [157, 350], [146, 364], [143, 400], [20, 400]],
    },
    armRight: {
      pin: [397, 126],
      round: 22,
      cut: [[500, 50], [340, 60], [342, 86], [352, 91], [364, 108], [371, 135], [374, 168], [366, 185], [360, 205], [360, 226], [365, 234], [363, 262], [379, 288], [388, 320], [390, 400], [500, 400]],
    },
  },
  briaroth: {
    feet: [262, 478],
    head: {
      pin: [280, 184],
      cut: [[205, 90], [230, 122], [228, 140], [228, 156], [231, 172], [236, 184], [247, 191], [256, 199], [270, 204], [300, 205], [313, 200], [320, 184], [321, 172], [318, 163], [327, 150], [345, 90]],
      gone: [[205, 90], [238, 125], [241, 138], [240, 152], [243, 166], [242, 178], [247, 190], [256, 199], [270, 204], [300, 205], [313, 200], [320, 184], [321, 172], [318, 163], [327, 150], [345, 90]],
      behind: { at: [281, 172], round: 29 },
    },
    armLeft: {
      pin: [165, 205],
      round: 34,
      cut: [[50, 140], [172, 140], [178, 163], [193, 178], [203, 200], [197, 220], [186, 234], [183, 250], [179, 267], [172, 284], [168, 300], [168, 330], [172, 345], [172, 391], [162, 398], [158, 430], [50, 430]],
    },
    armRight: {
      pin: [363, 214],
      round: 20,
      cut: [[450, 140], [346, 150], [347, 182], [348, 198], [353, 215], [357, 235], [350, 239], [346, 250], [341, 265], [341, 280], [343, 290], [344, 312], [349, 330], [359, 350], [361, 430], [450, 430]],
    },
  },
  emberoth: {
    feet: [250, 478],
    head: {
      pin: [271, 112],
      round: 24,
      cut: [[262, 40], [261, 88], [271, 112], [281, 132], [284, 140], [296, 146], [312, 143], [330, 158], [375, 158], [375, 40]],
    },
    armLeft: {
      pin: [168, 184],
      round: 27,
      cut: [[60, 140], [143, 140], [150, 166], [158, 180], [168, 184], [178, 192], [177, 210], [170, 219], [165, 290], [151, 318], [140, 335], [60, 335]],
    },
    armRight: {
      pin: [325, 203],
      round: 17,
      cut: [[450, 165], [346, 178], [335, 193], [318, 195], [311, 200], [309, 212], [303, 222], [310, 240], [322, 257], [338, 275], [362, 290], [366, 335], [450, 335]],
    },
  },
  thalune: {
    feet: [258, 474],
    head: {
      pin: [253, 159],
      round: 10,
      cut: [[215, 80], [226, 130], [239, 147], [243, 151], [248, 152], [256, 159], [264, 163], [273, 163], [286, 150], [296, 120], [296, 80]],
    },
    armLeft: {
      pin: [220, 204],
      round: 10,
      cut: [[170, 192], [208, 195], [220, 203], [229, 207], [228.5, 218], [224, 235], [222, 250], [221, 290], [219.5, 300], [219.5, 345], [170, 345]],
    },
    armRight: {
      pin: [289, 206],
      round: 4,
      cut: [[340, 196], [293, 199], [287, 206], [287, 213], [284, 222], [283.5, 250], [289, 268], [298, 290], [299, 340], [340, 340]],
      gone: [[340, 196], [293, 199], [289.5, 206], [289.5, 213], [287, 222], [286.5, 250], [291.5, 268], [298, 290], [299, 340], [340, 340]],
    },
  },
  zephyrn: {
    feet: [250, 450],
    head: {
      pin: [258, 188],
      round: 9,
      cut: [[215, 100], [227, 152], [235, 172], [246, 181.5], [251, 183], [258, 188], [266, 191], [274, 192], [289, 182], [302, 150], [302, 100]],
    },
    armLeft: {
      pin: [230, 211],
      round: 11,
      cut: [[155, 190], [222, 197], [233, 198], [241, 203], [242, 210], [239, 217], [236, 222], [232, 230], [225, 245], [216, 262], [205, 285], [204, 300], [205, 335], [155, 335]],
    },
    armRight: {
      pin: [285, 214],
      round: 5,
      cut: [[350, 195], [288, 202], [281, 205], [281, 213], [285, 221], [286, 228], [283, 238], [281, 250], [283, 262], [296, 281], [309, 298], [314, 325], [350, 325]],
    },
  },
  noctharn: {
    feet: [255, 452],
    head: {
      pin: [255, 92],
      round: 10,
      cut: [[222, 10], [230, 60], [240, 76], [245, 83], [251, 84], [258, 91], [265, 96], [273, 95], [283, 80], [294, 60], [294, 10]],
    },
    armLeft: {
      pin: [216, 146],
      round: 9,
      cut: [[175, 137], [206, 137], [216, 144], [225, 150], [226, 157], [223, 166], [221, 175], [218, 200], [216, 235], [216, 262], [222, 280], [224, 300], [224, 330], [175, 330]],
    },
    armRight: {
      pin: [290, 142],
      round: 4.5,
      cut: [[345, 126], [296, 130], [289, 135], [286.5, 145], [287, 160], [285, 180], [287, 200], [292, 222], [302, 240], [303, 262], [303, 330], [345, 330]],
    },
  },
  wanderyn: {
    feet: [258, 478],
    head: {
      pin: [256, 276],
      cut: [[170, 160], [180, 228], [193, 252], [202, 269], [220, 280], [235, 283], [252, 286], [270, 289], [290, 291], [313, 278], [332, 262], [340, 160]],
      behind: { at: [262, 262], round: 30 },
    },
    armLeft: {
      pin: [206, 320],
      round: 14,
      // The white paper left between the arm and the side goes to neither.
      cut: [[145, 300], [193, 300], [200, 307], [206, 320], [213, 333], [206, 341], [203, 350], [195.5, 371], [201, 378], [205, 385], [204, 394], [196, 396], [196, 420], [145, 420]],
      gone: [[145, 300], [193, 300], [200, 307], [206, 320], [213, 333], [214, 340], [213, 355], [203, 377], [204, 385], [203, 394], [197, 396], [196, 420], [145, 420]],
    },
    armRight: {
      pin: [303, 318],
      round: 5,
      cut: [[360, 300], [306, 307], [300, 311], [297.5, 318], [297.5, 342], [300, 357], [302, 362], [315, 375], [319, 410], [360, 410]],
    },
  },
};

/** How a body carries itself: how it breathes and sways while it stands, and how it moves when it acts. */
export interface Nature {
  /** One breath in or out, in seconds, and how much it grows. */
  breath: number;
  deep: number;
  /** How far the arms, the head, the cloak and the tail sway, in degrees. */
  arms: number;
  head: number;
  mantle: number;
  tail: number;
  /** For a body in the air: how high it floats up and how far it drifts, in percent of its picture, and how long one way takes. */
  float?: { up: number; side: number; time: number };
  /** From the wind-up to the hit, in milliseconds. A heavy body needs longer. */
  strike: number;
  /** How big its moves are, how far its arms may turn next to those of others, and how far it goes forward. */
  swing: number;
  reach: number;
  travel: number;
}

export const NATURES: Record<CreatureClassId, Nature> = {
  gravorn: { breath: 2.7, deep: 0.016, arms: 2.4, head: 1.4, mantle: 0.8, tail: 4, strike: 240, swing: 0.85, reach: 0.82, travel: 0.8 },
  briaroth: { breath: 2.5, deep: 0.017, arms: 3, head: 1.8, mantle: 1.2, tail: 5, strike: 230, swing: 0.9, reach: 0.78, travel: 0.85 },
  emberoth: { breath: 1.05, deep: 0.017, arms: 4, head: 2.2, mantle: 1.6, tail: 9, strike: 180, swing: 1, reach: 0.95, travel: 1 },
  thalune: { breath: 2, deep: 0.012, arms: 6, head: 3, mantle: 2.4, tail: 10, strike: 200, swing: 1, reach: 1, travel: 0.95 },
  zephyrn: { breath: 1.5, deep: 0.01, arms: 6, head: 2.4, mantle: 2.4, tail: 9, float: { up: 3.4, side: 0.6, time: 1.7 }, strike: 160, swing: 1.1, reach: 1, travel: 1.15 },
  noctharn: { breath: 2.3, deep: 0.012, arms: 4, head: 2.4, mantle: 2, tail: 8, float: { up: 1.8, side: 2.2, time: 3.1 }, strike: 190, swing: 1, reach: 1, travel: 1 },
  wanderyn: { breath: 1.4, deep: 0.018, arms: 5, head: 2.8, mantle: 1.8, tail: 10, strike: 180, swing: 1, reach: 1, travel: 1 },
};
