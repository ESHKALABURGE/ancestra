// How many rare skills one creature can have: docs/decisions/2027-01-01-four-parts-four-skills.md.

/** The most parts of one creature that can carry a rare skill, wild or bred. A boss is written on its own terms. */
export const MOST_RARE_PARTS = 2;

/**
 * The ultra skills: one for each part, won only from the awakened boss (docs/decisions/2027-01-01-the-awakened-boss.md).
 * They are rare skills that belong to none of the classes, so they are written as a class of their own with this id. No
 * creature is ever of it: a creature has at most one ultra part, and a class needs three.
 */
export const ULTRA_CLASS_ID = "ultra";
export const isUltra = (skill: { classId: string } | undefined): boolean => skill?.classId === ULTRA_CLASS_ID;
/** The most ultra parts a creature can have. An ultra part is one of its rare parts too. */
export const MOST_ULTRA_PARTS = 1;
