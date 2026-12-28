import { PHONE_MAX_WIDTH } from "../ui-kit/styles";

const matches = (query: string) => typeof window !== "undefined" && window.matchMedia?.(query)?.matches === true;

/** Whether the page is as narrow as a phone, where a card is read by pressing it first. */
export const onPhone = () => matches(`(max-width: ${PHONE_MAX_WIDTH})`);
/** Whether nothing can be read by pointing at it: a phone, and a tablet without a mouse. */
export const cannotPoint = () => onPhone() || matches("(hover: none)");
/** Whether the Collection page has room for only one of its two grids (teamScreenStyles.ts). */
export const oneGrid = () => matches("(max-width: 1120px)");
