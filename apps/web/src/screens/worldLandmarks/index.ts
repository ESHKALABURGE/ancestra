// Barrel exports for bespoke 27-map environmental landmarks and ambient atmosphere (#479).
export { CINDERBACK_MID_MAPS } from "./cinderbackMid";
export { CINDERBACK_NORTH_MAPS } from "./cinderbackNorth";
export { CINDERBACK_SOUTH_MAPS } from "./cinderbackSouth";
export {
  ALL_AMBIENT_PARTICLE_KINDS,
  ALL_LANDMARK_KINDS,
  ALL_MAP_ATMOSPHERES,
  lookupLandmarkAt,
  lookupMapAtmosphere,
} from "./registry";
export type {
  AmbientParticleKind,
  LandmarkKind,
  MapAtmosphereSpec,
  MapLandmark,
  RegionBiomeId,
} from "./types";
export { UNDERGLOW_MID_MAPS } from "./underglowMid";
export { UNDERGLOW_NORTH_MAPS } from "./underglowNorth";
export { UNDERGLOW_SOUTH_MAPS } from "./underglowSouth";
export { WAKESHORE_MID_MAPS } from "./wakeshoreMid";
export { WAKESHORE_NORTH_MAPS } from "./wakeshoreNorth";
export { WAKESHORE_SOUTH_MAPS } from "./wakeshoreSouth";
export {
  MapSectorTag,
  WorldAmbientLayer,
  WorldLandmarkLayer,
  WorldLandmarkOverlay,
  WorldLandmarkSprite,
  type MapSectorTagProps,
  type WorldAmbientLayerProps,
  type WorldLandmarkLayerProps,
  type WorldLandmarkOverlayProps,
  type WorldLandmarkSpriteProps,
} from "./WorldLandmarkLayer";
export { useWorldLandmarkStyles, worldLandmarkCss } from "./worldLandmarkStyles";
