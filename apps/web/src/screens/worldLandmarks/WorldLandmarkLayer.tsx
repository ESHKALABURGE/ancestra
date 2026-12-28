// Crisp 16-bit Daylight Shrine SVG landmark sprites, 15x15 grid overlay, ambient atmosphere layer,
// and compact sector badge across all 27 launch maps (#479).
import type { CSSProperties, ReactElement } from "react";
import { resolveMapAtmosphere } from "./registry";
import type {
  AmbientParticleKind,
  LandmarkDataSource,
  LandmarkKind,
  MapAtmosphereSpec,
  MapLandmarkPlacement,
  RegionBiomeId,
  ServerMapAtmosphere,
} from "./types";
import { useWorldLandmarkStyles } from "./worldLandmarkStyles";

const INK = "#1E172E";
const SHADOW = "rgba(30, 23, 46, 0.28)";

export interface WorldLandmarkSpriteProps {
  kind: LandmarkKind;
  accent?: string;
  label?: string;
  className?: string;
}

function GroundShadow({ x = 5, y = 26, w = 22, h = 4 }: { x?: number; y?: number; w?: number; h?: number }) {
  return (
    <g aria-hidden="true">
      <rect x={x + 2} y={y} width={w - 4} height={h} fill={SHADOW} />
      <rect x={x} y={y + 1} width={w} height={Math.max(1, h - 2)} fill={SHADOW} />
    </g>
  );
}

function renderLandmarkArt(kind: LandmarkKind, accent?: string): ReactElement {
  switch (kind) {
    // =========================================================================
    // WAKESHORE COASTAL PROPS (10)
    // =========================================================================
    case "driftwood_dock": {
      const wood = accent || "#9A6B43";
      return (
        <>
          <GroundShadow x={3} y={25} w={26} h={4} />
          {/* Lapping tide lines beneath pier */}
          <g className="anc-wl-anim-shimmer">
            <rect x={3} y={24} width={7} height={2} fill="#8FD8E8" />
            <rect x={14} y={26} width={11} height={2} fill="#C6F0F5" />
            <rect x={23} y={23} width={6} height={2} fill="#8FD8E8" />
          </g>
          {/* Twin timber pilings */}
          <rect x={6} y={13} width={5} height={14} fill={INK} />
          <rect x={7} y={14} width={3} height={12} fill="#6E4A2E" />
          <rect x={7} y={14} width={1} height={11} fill={wood} />
          <rect x={21} y={13} width={5} height={14} fill={INK} />
          <rect x={22} y={14} width={3} height={12} fill="#6E4A2E" />
          <rect x={22} y={14} width={1} height={11} fill={wood} />
          {/* Pier deck planks */}
          <rect x={3} y={16} width={26} height={8} fill={INK} />
          <rect x={4} y={17} width={24} height={6} fill={wood} />
          <rect x={4} y={17} width={24} height={2} fill="#C99A6B" />
          <rect x={4} y={21} width={24} height={2} fill="#6E4A2E" />
          {/* Plank seams */}
          <rect x={9} y={17} width={1} height={6} fill="#4B301D" />
          <rect x={15} y={17} width={1} height={6} fill="#4B301D" />
          <rect x={21} y={17} width={1} height={6} fill="#4B301D" />
          {/* Gilded bollard caps & coiled rope */}
          <rect x={7} y={12} width={3} height={2} fill="#F2B33D" />
          <rect x={22} y={12} width={3} height={2} fill="#F2B33D" />
          <rect x={12} y={14} width={5} height={3} fill={INK} />
          <rect x={13} y={15} width={3} height={2} fill="#F6E7C1" />
        </>
      );
    }

    case "sun_shrine_arch": {
      const gold = accent || "#F2B33D";
      return (
        <>
          <GroundShadow x={4} y={26} w={24} h={4} />
          {/* Left & right stone plinths */}
          <rect x={6} y={24} width={6} height={4} fill={INK} />
          <rect x={7} y={25} width={4} height={2} fill="#CFC6B4" />
          <rect x={20} y={24} width={6} height={4} fill={INK} />
          <rect x={21} y={25} width={4} height={2} fill="#CFC6B4" />
          {/* Pillars */}
          <rect x={7} y={10} width={4} height={15} fill={INK} />
          <rect x={8} y={11} width={2} height={13} fill="#9A6B43" />
          <rect x={8} y={11} width={1} height={13} fill="#C99A6B" />
          <rect x={21} y={10} width={4} height={15} fill={INK} />
          <rect x={22} y={11} width={2} height={13} fill="#9A6B43" />
          <rect x={22} y={11} width={1} height={13} fill="#C99A6B" />
          {/* Lower tie-beam */}
          <rect x={5} y={12} width={22} height={3} fill={INK} />
          <rect x={6} y={13} width={20} height={1} fill="#B5402F" />
          {/* Upturned shrine roof lintel */}
          <rect x={3} y={6} width={26} height={5} fill={INK} />
          <rect x={2} y={5} width={4} height={3} fill={INK} />
          <rect x={26} y={5} width={4} height={3} fill={INK} />
          <rect x={4} y={7} width={24} height={3} fill="#6E4A2E" />
          <rect x={3} y={6} width={26} height={2} fill={gold} />
          <rect x={5} y={6} width={22} height={1} fill="#FFE17D" />
          {/* Sun medallion & swaying tassels */}
          <rect x={14} y={9} width={4} height={5} fill={INK} />
          <rect x={15} y={10} width={2} height={3} fill="#FFE17D" />
          <g className="anc-wl-anim-sway">
            <rect x={12} y={15} width={2} height={5} fill="#FBF3DE" />
            <rect x={18} y={15} width={2} height={5} fill="#FBF3DE" />
          </g>
        </>
      );
    }

    case "tidepool_ring": {
      const water = accent || "#286C8A";
      return (
        <>
          <GroundShadow x={4} y={24} w={24} h={5} />
          {/* Outer smooth coastal stone ring */}
          <rect x={6} y={13} width={20} height={13} fill={INK} />
          <rect x={4} y={15} width={24} height={9} fill={INK} />
          <rect x={7} y={14} width={18} height={11} fill="#CFC6B4" />
          <rect x={5} y={16} width={22} height={7} fill="#E2DACB" />
          {/* Stone shading bevels */}
          <rect x={6} y={22} width={20} height={2} fill="#8E8473" />
          <rect x={7} y={14} width={5} height={2} fill="#F6E7C1" />
          <rect x={20} y={14} width={5} height={2} fill="#F6E7C1" />
          {/* Inner glowing tidal pool */}
          <rect x={8} y={16} width={16} height={7} fill={INK} />
          <rect x={9} y={17} width={14} height={5} fill={water} />
          <rect x={10} y={18} width={11} height={3} fill="#6BC3C8" />
          {/* Animated shimmer & tiny coral starfish */}
          <g className="anc-wl-anim-shimmer">
            <rect x={11} y={18} width={4} height={1} fill="#E0FBFC" />
            <rect x={17} y={20} width={3} height={1} fill="#E0FBFC" />
          </g>
          <rect x={14} y={19} width={3} height={2} fill="#E07A5F" />
          <rect x={15} y={18} width={1} height={4} fill="#F4A261" />
        </>
      );
    }

    case "lighthouse_ruin": {
      const stone = accent || "#E2DACB";
      return (
        <>
          <GroundShadow x={6} y={26} w={20} h={4} />
          {/* Stepped stone foundation */}
          <rect x={7} y={22} width={18} height={6} fill={INK} />
          <rect x={8} y={23} width={16} height={4} fill="#8E8473" />
          <rect x={8} y={23} width={16} height={1} fill={stone} />
          {/* Tapered watchtower shaft with crumbled top */}
          <rect x={9} y={8} width={14} height={15} fill={INK} />
          <rect x={10} y={9} width={12} height={13} fill={stone} />
          <rect x={10} y={9} width={4} height={13} fill="#FBF3DE" />
          <rect x={18} y={9} width={4} height={13} fill="#BFB49F" />
          {/* Crumbled battlements */}
          <rect x={9} y={5} width={4} height={4} fill={INK} />
          <rect x={10} y={6} width={2} height={3} fill={stone} />
          <rect x={19} y={7} width={4} height={3} fill={INK} />
          <rect x={20} y={8} width={2} height={2} fill="#BFB49F" />
          {/* Red weathered stripe & moss */}
          <rect x={10} y={14} width={12} height={3} fill="#B5402F" />
          <rect x={10} y={14} width={4} height={3} fill="#D6624D" />
          <rect x={10} y={20} width={3} height={3} fill="#3F7A33" />
          <rect x={19} y={17} width={3} height={2} fill="#3F7A33" />
          {/* Arched door & warm copper beacon glint */}
          <rect x={14} y={21} width={4} height={6} fill={INK} />
          <rect x={15} y={22} width={2} height={5} fill="#4B301D" />
          <g className="anc-wl-anim-flicker">
            <rect x={14} y={6} width={4} height={3} fill="#FFE17D" />
            <rect x={15} y={5} width={2} height={2} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "sea_stack_arch": {
      const rock = accent || "#8E8473";
      return (
        <>
          <GroundShadow x={3} y={25} w={26} h={4} />
          {/* Surf foam at base */}
          <g className="anc-wl-anim-shimmer">
            <rect x={3} y={24} width={8} height={2} fill="#D7F4FA" />
            <rect x={21} y={24} width={8} height={2} fill="#D7F4FA" />
            <rect x={12} y={25} width={8} height={2} fill="#8FD8E8" />
          </g>
          {/* Twin limestone piers & top arch */}
          <rect x={4} y={11} width={24} height={14} fill={INK} />
          <rect x={7} y={7} width={18} height={6} fill={INK} />
          {/* Arch cutout showing bright sea air */}
          <rect x={11} y={16} width={10} height={9} fill="#286C8A" />
          <rect x={12} y={15} width={8} height={10} fill="#6BC3C8" />
          {/* Sedimentary rock fills */}
          <rect x={5} y={12} width={6} height={12} fill={rock} />
          <rect x={21} y={12} width={6} height={12} fill="#6B6253" />
          <rect x={8} y={8} width={16} height={6} fill="#CFC6B4" />
          <rect x={6} y={12} width={20} height={3} fill={rock} />
          {/* Sunlit crown grass tuft */}
          <rect x={10} y={6} width={12} height={3} fill="#3F7A33" />
          <rect x={12} y={5} width={7} height={2} fill="#66A652" />
        </>
      );
    }

    case "wildflower_cairn": {
      const bloom = accent || "#F2B33D";
      return (
        <>
          <GroundShadow x={6} y={25} w={20} h={4} />
          {/* Mossy turf patch */}
          <rect x={6} y={22} width={20} height={4} fill="#3F7A33" />
          <rect x={8} y={21} width={16} height={3} fill="#5C9E4A" />
          {/* Stacked balanced stones (3 tiers) */}
          <rect x={8} y={18} width={16} height={6} fill={INK} />
          <rect x={9} y={19} width={14} height={4} fill="#BFB49F" />
          <rect x={9} y={19} width={11} height={2} fill="#E2DACB" />
          <rect x={10} y={13} width={12} height={6} fill={INK} />
          <rect x={11} y={14} width={10} height={4} fill="#CFC6B4" />
          <rect x={11} y={14} width={7} height={2} fill="#F6E7C1" />
          <rect x={12} y={9} width={8} height={5} fill={INK} />
          <rect x={13} y={10} width={6} height={3} fill="#E2DACB" />
          <rect x={13} y={10} width={4} height={1} fill="#FBF3DE" />
          {/* Swaying coastal wildflowers around base */}
          <g className="anc-wl-anim-sway">
            <rect x={6} y={19} width={3} height={3} fill={bloom} />
            <rect x={7} y={20} width={1} height={1} fill="#FFFFFF" />
            <rect x={23} y={18} width={3} height={3} fill={bloom} />
            <rect x={24} y={19} width={1} height={1} fill="#FFFFFF" />
            <rect x={14} y={22} width={3} height={2} fill="#E07A5F" />
          </g>
        </>
      );
    }

    case "harbor_lantern": {
      const glow = accent || "#FFE17D";
      return (
        <>
          <GroundShadow x={9} y={26} w={14} h={4} />
          {/* Stone plinth */}
          <rect x={10} y={23} width={8} height={4} fill={INK} />
          <rect x={11} y={24} width={6} height={2} fill="#CFC6B4" />
          {/* Timber post & curved iron arm */}
          <rect x={12} y={6} width={4} height={18} fill={INK} />
          <rect x={13} y={7} width={2} height={16} fill="#6E4A2E" />
          <rect x={13} y={7} width={1} height={16} fill="#9A6B43" />
          <rect x={15} y={6} width={9} height={3} fill={INK} />
          <rect x={16} y={7} width={7} height={1} fill="#C98A1B" />
          {/* Hanging brass lantern housing */}
          <rect x={19} y={9} width={7} height={9} fill={INK} />
          <rect x={20} y={10} width={5} height={1} fill="#A36A12" />
          <rect x={20} y={16} width={5} height={1} fill="#A36A12" />
          {/* Warm flickering lantern core & halo */}
          <g className="anc-wl-anim-flicker">
            <rect x={18} y={10} width={9} height={7} fill={glow} opacity="0.28" />
            <rect x={20} y={11} width={5} height={5} fill={glow} />
            <rect x={21} y={12} width={3} height={3} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "coral_outcrop": {
      const coral = accent || "#E07A5F";
      return (
        <>
          <GroundShadow x={5} y={25} w={22} h={4} />
          {/* Tidal base */}
          <g className="anc-wl-anim-shimmer">
            <rect x={4} y={24} width={24} height={2} fill="#8FD8E8" />
            <rect x={8} y={25} width={16} height={2} fill="#C6F0F5" />
          </g>
          {/* Branching coral silhouette */}
          <rect x={12} y={14} width={8} height={11} fill={INK} />
          <rect x={6} y={11} width={7} height={10} fill={INK} />
          <rect x={19} y={10} width={7} height={11} fill={INK} />
          <rect x={14} y={8} width={5} height={8} fill={INK} />
          {/* Coral body & warm sunlit tips */}
          <rect x={13} y={15} width={6} height={9} fill="#B84B3E" />
          <rect x={7} y={12} width={5} height={8} fill={coral} />
          <rect x={20} y={11} width={5} height={9} fill={coral} />
          <rect x={15} y={9} width={3} height={8} fill={coral} />
          <rect x={8} y={12} width={2} height={3} fill="#FFBE98" />
          <rect x={15} y={9} width={2} height={3} fill="#FFBE98" />
          <rect x={21} y={11} width={2} height={3} fill="#FFBE98" />
          {/* Ochre sea polyps */}
          <rect x={10} y={20} width={3} height={3} fill="#F2B33D" />
          <rect x={19} y={19} width={3} height={3} fill="#F2B33D" />
        </>
      );
    }

    case "ancient_waystone": {
      const stone = accent || "#CFC6B4";
      return (
        <>
          <GroundShadow x={7} y={26} w={18} h={4} />
          {/* Mossy base collar */}
          <rect x={8} y={23} width={16} height={4} fill={INK} />
          <rect x={9} y={24} width={14} height={2} fill="#3F7A33" />
          {/* Tapered beveled sandstone stele */}
          <rect x={10} y={5} width={12} height={19} fill={INK} />
          <rect x={12} y={3} width={8} height={3} fill={INK} />
          <rect x={11} y={6} width={10} height={17} fill={stone} />
          <rect x={13} y={4} width={6} height={3} fill="#FBF3DE" />
          <rect x={11} y={6} width={3} height={17} fill="#E2DACB" />
          <rect x={18} y={6} width={3} height={17} fill="#8E8473" />
          {/* Carved golden ancestor spiral */}
          <g className="anc-wl-anim-pulse">
            <rect x={13} y={9} width={6} height={2} fill="#F2B33D" />
            <rect x={17} y={11} width={2} height={4} fill="#F2B33D" />
            <rect x={13} y={13} width={4} height={2} fill="#FFE17D" />
            <rect x={15} y={17} width={2} height={4} fill="#C98A1B" />
          </g>
        </>
      );
    }

    case "wind_chime_post": {
      const chime = accent || "#F6E7C1";
      return (
        <>
          <GroundShadow x={8} y={26} w={16} h={4} />
          {/* Timber vertical post & crossbar */}
          <rect x={9} y={6} width={4} height={21} fill={INK} />
          <rect x={10} y={7} width={2} height={19} fill="#6E4A2E" />
          <rect x={10} y={7} width={1} height={19} fill="#9A6B43" />
          <rect x={8} y={7} width={17} height={3} fill={INK} />
          <rect x={9} y={8} width={15} height={1} fill="#F2B33D" />
          {/* Three swaying brass/shell chimes & fluttering ribbon */}
          <g className="anc-wl-anim-sway">
            <rect x={15} y={10} width={2} height={8} fill={INK} />
            <rect x={15} y={11} width={2} height={6} fill={chime} />
            <rect x={18} y={10} width={2} height={10} fill={INK} />
            <rect x={18} y={11} width={2} height={8} fill="#FFE17D" />
            <rect x={21} y={10} width={2} height={7} fill={INK} />
            <rect x={21} y={11} width={2} height={5} fill={chime} />
            {/* Tassel cloth */}
            <rect x={18} y={20} width={3} height={4} fill="#B5402F" />
          </g>
        </>
      );
    }

    // =========================================================================
    // CINDERBACK VOLCANIC PROPS (10)
    // =========================================================================
    case "fumarole_vent": {
      const ventGlow = accent || "#FF8A3D";
      return (
        <>
          <GroundShadow x={4} y={25} w={24} h={4} />
          {/* Rising volcanic steam wisps */}
          <g className="anc-wl-anim-rise">
            <rect x={13} y={4} width={6} height={3} fill="#D7CFC8" opacity="0.72" />
            <rect x={11} y={8} width={5} height={3} fill="#C4B9B0" opacity="0.65" />
            <rect x={16} y={7} width={5} height={3} fill="#E6DFD8" opacity="0.6" />
          </g>
          {/* Dark basalt cone */}
          <rect x={6} y={18} width={20} height={8} fill={INK} />
          <rect x={9} y={13} width={14} height={7} fill={INK} />
          <rect x={7} y={19} width={18} height={6} fill="#4A3D3B" />
          <rect x={10} y={14} width={12} height={6} fill="#5E4D4A" />
          <rect x={18} y={15} width={6} height={10} fill="#362B2A" />
          {/* Glowing magma throat crack */}
          <g className="anc-wl-anim-flicker">
            <rect x={12} y={13} width={8} height={3} fill={ventGlow} />
            <rect x={14} y={14} width={4} height={2} fill="#FFE17D" />
            <rect x={15} y={17} width={2} height={4} fill={ventGlow} />
          </g>
        </>
      );
    }

    case "obsidian_arch": {
      const vein = accent || "#6E4E5C";
      return (
        <>
          <GroundShadow x={4} y={26} w={24} h={4} />
          {/* Razor-faceted obsidian legs & pointed arch */}
          <rect x={5} y={11} width={6} height={16} fill={INK} />
          <rect x={21} y={11} width={6} height={16} fill={INK} />
          <rect x={7} y={6} width={18} height={7} fill={INK} />
          <rect x={11} y={4} width={10} height={4} fill={INK} />
          {/* Glossy obsidian facets */}
          <rect x={6} y={12} width={4} height={14} fill="#33273B" />
          <rect x={6} y={12} width={2} height={14} fill={vein} />
          <rect x={22} y={12} width={4} height={14} fill="#2A2033" />
          <rect x={8} y={7} width={16} height={5} fill="#3D2E47" />
          <rect x={12} y={5} width={8} height={3} fill={vein} />
          {/* Pulsing ember keystone vein */}
          <g className="anc-wl-anim-pulse">
            <rect x={14} y={7} width={4} height={4} fill="#FF6B2B" />
            <rect x={15} y={8} width={2} height={2} fill="#FFE17D" />
            <rect x={8} y={16} width={1} height={5} fill="#FF8A3D" />
            <rect x={23} y={16} width={1} height={5} fill="#FF8A3D" />
          </g>
        </>
      );
    }

    case "charred_totem": {
      const ember = accent || "#D97336";
      return (
        <>
          <GroundShadow x={8} y={26} w={16} h={4} />
          {/* Stacked carved scorched totem pole */}
          <rect x={11} y={4} width={10} height={23} fill={INK} />
          <rect x={8} y={9} width={16} height={4} fill={INK} />
          <rect x={12} y={5} width={8} height={21} fill="#3D2F2C" />
          <rect x={12} y={5} width={3} height={21} fill="#5C4641" />
          <rect x={9} y={10} width={14} height={2} fill="#5C4641" />
          {/* Carved horizontal mask bands */}
          <rect x={12} y={13} width={8} height={1} fill={INK} />
          <rect x={12} y={20} width={8} height={1} fill={INK} />
          {/* Glowing carved ember eye-slits */}
          <g className="anc-wl-anim-flicker">
            <rect x={13} y={7} width={2} height={2} fill={ember} />
            <rect x={17} y={7} width={2} height={2} fill={ember} />
            <rect x={13} y={15} width={2} height={2} fill="#FFE17D" />
            <rect x={17} y={15} width={2} height={2} fill="#FFE17D" />
            <rect x={14} y={22} width={4} height={2} fill={ember} />
          </g>
        </>
      );
    }

    case "basalt_pillar": {
      const basalt = accent || "#54413C";
      return (
        <>
          <GroundShadow x={4} y={26} w={24} h={4} />
          {/* Left short hexagonal column */}
          <rect x={5} y={15} width={8} height={12} fill={INK} />
          <rect x={6} y={16} width={6} height={10} fill="#463836" />
          <rect x={6} y={16} width={3} height={10} fill={basalt} />
          <rect x={6} y={16} width={6} height={2} fill="#8C7B75" />
          {/* Center tall basalt spire */}
          <rect x={11} y={5} width={10} height={22} fill={INK} />
          <rect x={12} y={6} width={8} height={20} fill={basalt} />
          <rect x={12} y={6} width={4} height={20} fill="#6E5954" />
          <rect x={12} y={6} width={8} height={2} fill="#A3928B" />
          {/* Right medium column */}
          <rect x={19} y={12} width={8} height={15} fill={INK} />
          <rect x={20} y={13} width={6} height={13} fill="#3B2F2D" />
          <rect x={20} y={13} width={3} height={13} fill={basalt} />
          <rect x={20} y={13} width={6} height={2} fill="#857570" />
        </>
      );
    }

    case "magma_fissure": {
      const magma = accent || "#FF6B2B";
      return (
        <>
          <GroundShadow x={3} y={22} w={26} h={6} />
          {/* Fractured volcanic crust slab */}
          <rect x={4} y={14} width={24} height={11} fill={INK} />
          <rect x={5} y={15} width={22} height={9} fill="#382B2B" />
          <rect x={6} y={15} width={8} height={3} fill="#52403E" />
          <rect x={18} y={21} width={8} height={3} fill="#52403E" />
          {/* Jagged molten fissure veins */}
          <g className="anc-wl-anim-flicker">
            <rect x={7} y={18} width={6} height={3} fill={magma} />
            <rect x={12} y={16} width={8} height={4} fill={magma} />
            <rect x={18} y={18} width={7} height={3} fill={magma} />
            <rect x={13} y={17} width={5} height={2} fill="#FFE17D" />
            <rect x={15} y={18} width={2} height={1} fill="#FFFFFF" />
            <rect x={10} y={21} width={4} height={2} fill="#FF8A3D" />
          </g>
        </>
      );
    }

    case "ash_cairn": {
      const ash = accent || "#C4946E";
      return (
        <>
          <GroundShadow x={6} y={25} w={20} h={4} />
          {/* Pale ash drift ring */}
          <rect x={6} y={23} width={20} height={3} fill="#A3968F" />
          <rect x={9} y={22} width={14} height={2} fill="#C7BDB6" />
          {/* Stacked dark pumice stones */}
          <rect x={8} y={17} width={16} height={6} fill={INK} />
          <rect x={9} y={18} width={14} height={4} fill="#524644" />
          <rect x={9} y={18} width={9} height={2} fill="#7A6B66" />
          <rect x={10} y={12} width={12} height={6} fill={INK} />
          <rect x={11} y={13} width={10} height={4} fill="#665753" />
          <rect x={11} y={13} width={6} height={2} fill={ash} />
          {/* Glowing ember crown shard */}
          <rect x={13} y={8} width={6} height={5} fill={INK} />
          <g className="anc-wl-anim-flicker">
            <rect x={14} y={9} width={4} height={3} fill="#FF7E2E" />
            <rect x={15} y={9} width={2} height={2} fill="#FFE17D" />
          </g>
        </>
      );
    }

    case "ember_brazier": {
      const flame = accent || "#F5A53D";
      return (
        <>
          <GroundShadow x={7} y={26} w={18} h={4} />
          {/* Iron tripod & stone bowl */}
          <rect x={9} y={20} width={4} height={7} fill={INK} />
          <rect x={19} y={20} width={4} height={7} fill={INK} />
          <rect x={14} y={21} width={4} height={6} fill={INK} />
          <rect x={7} y={14} width={18} height={8} fill={INK} />
          <rect x={8} y={15} width={16} height={6} fill="#524644" />
          <rect x={8} y={15} width={16} height={2} fill="#85746E" />
          <rect x={10} y={21} width={2} height={5} fill="#6E5D58" />
          <rect x={20} y={21} width={2} height={5} fill="#6E5D58" />
          {/* Dancing fire bowl flames */}
          <g className="anc-wl-anim-flicker">
            <rect x={9} y={8} width={14} height={7} fill={flame} opacity="0.28" />
            <rect x={10} y={10} width={12} height={5} fill="#D94E28" />
            <rect x={12} y={7} width={8} height={8} fill={flame} />
            <rect x={14} y={9} width={4} height={5} fill="#FFE17D" />
            <rect x={15} y={11} width={2} height={3} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "caldera_monolith": {
      const core = accent || "#E85D2A";
      return (
        <>
          <GroundShadow x={6} y={26} w={20} h={4} />
          {/* Imposing volcanic obelisk */}
          <rect x={9} y={4} width={14} height={23} fill={INK} />
          <rect x={11} y={2} width={10} height={3} fill={INK} />
          <rect x={10} y={5} width={12} height={21} fill="#3E3233" />
          <rect x={10} y={5} width={4} height={21} fill="#5E4D4E" />
          <rect x={12} y={3} width={8} height={3} fill="#6E5B5C" />
          {/* Central molten rune channel */}
          <g className="anc-wl-anim-pulse">
            <rect x={15} y={6} width={2} height={17} fill={core} />
            <rect x={13} y={10} width={6} height={2} fill="#FF8A3D" />
            <rect x={13} y={16} width={6} height={2} fill="#FF8A3D" />
            <rect x={15} y={10} width={2} height={8} fill="#FFE17D" />
          </g>
        </>
      );
    }

    case "slag_ribcage": {
      const bone = accent || "#C45E3B";
      return (
        <>
          <GroundShadow x={4} y={25} w={24} h={4} />
          {/* Charred mound & glowing coals inside */}
          <rect x={6} y={22} width={20} height={4} fill="#382B2B" />
          <g className="anc-wl-anim-flicker">
            <rect x={11} y={22} width={10} height={3} fill="#FF6B2B" />
            <rect x={14} y={23} width={4} height={2} fill="#FFE17D" />
          </g>
          {/* Three curved fossilized slag ribs */}
          <rect x={5} y={12} width={5} height={13} fill={INK} />
          <rect x={8} y={9} width={5} height={6} fill={INK} />
          <rect x={6} y={13} width={3} height={11} fill={bone} />
          <rect x={9} y={10} width={3} height={4} fill="#D9A88F" />

          <rect x={13} y={9} width={6} height={15} fill={INK} />
          <rect x={14} y={10} width={4} height={12} fill="#A3725C" />
          <rect x={14} y={10} width={2} height={10} fill="#D9A88F" />

          <rect x={22} y={12} width={5} height={13} fill={INK} />
          <rect x={19} y={9} width={5} height={6} fill={INK} />
          <rect x={23} y={13} width={3} height={11} fill={bone} />
          <rect x={20} y={10} width={3} height={4} fill="#D9A88F" />
        </>
      );
    }

    case "lava_bridge_post": {
      const coal = accent || "#F08A3C";
      return (
        <>
          <GroundShadow x={8} y={26} w={16} h={4} />
          {/* Heavy stone & iron bridge bollard */}
          <rect x={10} y={10} width={10} height={17} fill={INK} />
          <rect x={11} y={11} width={8} height={15} fill="#4A3E3E" />
          <rect x={11} y={11} width={3} height={15} fill="#6E5D5C" />
          {/* Iron chain link draping right */}
          <rect x={19} y={16} width={7} height={3} fill={INK} />
          <rect x={20} y={17} width={5} height={1} fill="#9A8E8C" />
          <rect x={23} y={19} width={4} height={4} fill={INK} />
          <rect x={24} y={20} width={2} height={2} fill="#7A6E6C" />
          {/* Glowing amber signal coal cap */}
          <rect x={11} y={6} width={8} height={5} fill={INK} />
          <g className="anc-wl-anim-flicker">
            <rect x={12} y={7} width={6} height={3} fill={coal} />
            <rect x={13} y={7} width={4} height={2} fill="#FFE17D" />
          </g>
        </>
      );
    }

    // =========================================================================
    // UNDERGLOW CAVERN PROPS (10)
    // =========================================================================
    case "crystal_spire": {
      const gem = accent || "#67E8F9";
      return (
        <>
          <GroundShadow x={5} y={26} w={22} h={4} />
          {/* Slate base */}
          <rect x={7} y={22} width={18} height={5} fill={INK} />
          <rect x={8} y={23} width={16} height={3} fill="#3F3659" />
          {/* Left crystal needle */}
          <rect x={7} y={12} width={6} height={12} fill={INK} />
          <rect x={8} y={13} width={4} height={10} fill="#38BDF8" />
          <rect x={8} y={13} width={2} height={9} fill={gem} />
          {/* Center tall crystal spire */}
          <rect x={12} y={4} width={8} height={20} fill={INK} />
          <rect x={14} y={2} width={4} height={3} fill={INK} />
          <rect x={13} y={5} width={6} height={18} fill={gem} />
          <rect x={16} y={5} width={3} height={18} fill="#2B8AB8" />
          <rect x={14} y={3} width={3} height={10} fill="#E0FBFC" />
          {/* Right crystal shard */}
          <rect x={19} y={13} width={6} height={11} fill={INK} />
          <rect x={20} y={14} width={4} height={9} fill={gem} />
          <rect x={22} y={14} width={2} height={9} fill="#2B8AB8" />
          {/* Bioluminescent twinkle */}
          <g className="anc-wl-anim-pulse">
            <rect x={14} y={6} width={2} height={4} fill="#FFFFFF" />
            <rect x={9} y={15} width={1} height={2} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "spore_lantern": {
      const spore = accent || "#6EE7B7";
      return (
        <>
          <GroundShadow x={8} y={26} w={16} h={4} />
          {/* Curved glowing fungal stalk */}
          <rect x={10} y={10} width={5} height={17} fill={INK} />
          <rect x={11} y={11} width={3} height={15} fill="#5C4E78" />
          <rect x={11} y={11} width={1} height={15} fill="#8D7CB0" />
          <rect x={13} y={7} width={9} height={4} fill={INK} />
          <rect x={14} y={8} width={7} height={2} fill="#7B6A9C" />
          {/* Bell mushroom lantern cap */}
          <rect x={17} y={9} width={9} height={7} fill={INK} />
          <rect x={18} y={10} width={7} height={3} fill="#3B6E8C" />
          <rect x={19} y={10} width={3} height={2} fill={spore} />
          {/* Luminous gills & floating spore glow */}
          <g className="anc-wl-anim-flicker">
            <rect x={17} y={13} width={9} height={6} fill={spore} opacity="0.28" />
            <rect x={18} y={13} width={7} height={3} fill={spore} />
            <rect x={20} y={14} width={3} height={2} fill="#FFFFFF" />
            <rect x={21} y={18} width={2} height={2} fill={spore} />
          </g>
        </>
      );
    }

    case "glow_pool": {
      const pool = accent || "#38BDF8";
      return (
        <>
          <GroundShadow x={4} y={24} w={24} h={5} />
          {/* Dark wet cavern slate rim */}
          <rect x={5} y={13} width={22} height={13} fill={INK} />
          <rect x={3} y={15} width={26} height={9} fill={INK} />
          <rect x={6} y={14} width={20} height={11} fill="#392F54" />
          <rect x={4} y={16} width={24} height={7} fill="#4D4070" />
          {/* Concentric bioluminescent pool */}
          <rect x={7} y={16} width={18} height={7} fill={INK} />
          <rect x={8} y={17} width={16} height={5} fill={pool} />
          <rect x={10} y={18} width={12} height={3} fill="#A5F3FC" />
          <g className="anc-wl-anim-shimmer">
            <rect x={12} y={19} width={8} height={1} fill="#FFFFFF" />
            <rect x={9} y={17} width={2} height={1} fill="#FFFFFF" />
            <rect x={21} y={21} width={2} height={1} fill="#E0FBFC" />
          </g>
        </>
      );
    }

    case "rune_obelisk": {
      const rune = accent || "#7DD3FC";
      return (
        <>
          <GroundShadow x={7} y={26} w={18} h={4} />
          {/* Plinth */}
          <rect x={8} y={23} width={16} height={4} fill={INK} />
          <rect x={9} y={24} width={14} height={2} fill="#4D4070" />
          {/* Dark cavern stele */}
          <rect x={10} y={4} width={12} height={20} fill={INK} />
          <rect x={12} y={2} width={8} height={3} fill={INK} />
          <rect x={11} y={5} width={10} height={18} fill="#352B4F" />
          <rect x={11} y={5} width={3} height={18} fill="#504275" />
          <rect x={13} y={3} width={6} height={3} fill="#62528C" />
          {/* Stacked glowing ancestor glyphs */}
          <g className="anc-wl-anim-pulse">
            <rect x={14} y={7} width={4} height={2} fill={rune} />
            <rect x={15} y={9} width={2} height={3} fill="#FFFFFF" />
            <rect x={13} y={13} width={6} height={2} fill={rune} />
            <rect x={15} y={16} width={2} height={2} fill="#FFFFFF" />
            <rect x={14} y={19} width={4} height={2} fill={rune} />
          </g>
        </>
      );
    }

    case "fungal_canopy_arch": {
      const cap = accent || "#5EEAD4";
      return (
        <>
          <GroundShadow x={4} y={26} w={24} h={4} />
          {/* Twin curved fungal stems */}
          <rect x={6} y={14} width={5} height={13} fill={INK} />
          <rect x={7} y={15} width={3} height={11} fill="#CFC6E8" />
          <rect x={21} y={14} width={5} height={13} fill={INK} />
          <rect x={22} y={15} width={3} height={11} fill="#B3A7D1" />
          {/* Interlocking glowing canopy caps */}
          <rect x={3} y={7} width={26} height={9} fill={INK} />
          <rect x={6} y={5} width={20} height={4} fill={INK} />
          <rect x={4} y={8} width={24} height={6} fill="#5D3E8F" />
          <rect x={7} y={6} width={18} height={4} fill="#7B56B5" />
          {/* Glowing bioluminescent spots */}
          <rect x={7} y={9} width={3} height={2} fill={cap} />
          <rect x={14} y={7} width={4} height={2} fill={cap} />
          <rect x={22} y={9} width={3} height={2} fill={cap} />
          {/* Hanging swaying spore threads */}
          <g className="anc-wl-anim-sway">
            <rect x={12} y={15} width={1} height={5} fill={cap} />
            <rect x={16} y={15} width={1} height={6} fill="#FFFFFF" />
            <rect x={20} y={15} width={1} height={4} fill={cap} />
          </g>
        </>
      );
    }

    case "prism_cluster": {
      const prism = accent || "#A5F3FC";
      return (
        <>
          <GroundShadow x={5} y={25} w={22} h={4} />
          {/* Dark mineral rock bed */}
          <rect x={7} y={21} width={18} height={5} fill={INK} />
          <rect x={8} y={22} width={16} height={3} fill="#392A54" />
          {/* Starburst faceted prisms */}
          <rect x={6} y={14} width={6} height={9} fill={INK} />
          <rect x={7} y={15} width={4} height={7} fill="#C084FC" />
          <rect x={12} y={8} width={8} height={15} fill={INK} />
          <rect x={13} y={9} width={6} height={13} fill={prism} />
          <rect x={16} y={9} width={3} height={13} fill="#67E8F9" />
          <rect x={20} y={13} width={6} height={10} fill={INK} />
          <rect x={21} y={14} width={4} height={8} fill="#E879F9" />
          {/* Sparkling diamond refraction */}
          <g className="anc-wl-anim-pulse">
            <rect x={15} y={6} width={2} height={4} fill="#FFFFFF" />
            <rect x={14} y={7} width={4} height={2} fill="#FFFFFF" />
            <rect x={8} y={16} width={2} height={2} fill="#FFFFFF" />
            <rect x={22} y={15} width={2} height={2} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "cavern_waterfall": {
      const fall = accent || "#93C5FD";
      return (
        <>
          <GroundShadow x={4} y={25} w={24} h={4} />
          {/* Dark tiered cliff face */}
          <rect x={5} y={5} width={22} height={20} fill={INK} />
          <rect x={6} y={6} width={20} height={18} fill="#392A54" />
          <rect x={6} y={6} width={6} height={18} fill="#503E73" />
          <rect x={20} y={6} width={6} height={18} fill="#2A1F40" />
          {/* Shimmering cascading subterranean ribbons */}
          <rect x={11} y={6} width={10} height={17} fill="#286C8A" />
          <g className="anc-wl-anim-shimmer">
            <rect x={12} y={6} width={3} height={17} fill={fall} />
            <rect x={17} y={6} width={3} height={17} fill="#BAE6FD" />
            <rect x={15} y={9} width={2} height={12} fill="#FFFFFF" />
          </g>
          {/* Foaming mist basin */}
          <g className="anc-wl-anim-rise">
            <rect x={8} y={22} width={16} height={3} fill="#E0F2FE" />
            <rect x={10} y={21} width={12} height={2} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "amethyst_geode": {
      const crystal = accent || "#C084FC";
      return (
        <>
          <GroundShadow x={5} y={25} w={22} h={4} />
          {/* Cracked round cavern boulder shell */}
          <rect x={6} y={10} width={20} height={16} fill={INK} />
          <rect x={8} y={8} width={16} height={19} fill={INK} />
          <rect x={7} y={11} width={18} height={14} fill="#524869" />
          <rect x={9} y={9} width={14} height={17} fill="#665A80" />
          {/* Inner split cavity lined with violet amethyst */}
          <rect x={10} y={12} width={12} height={11} fill={INK} />
          <rect x={11} y={13} width={10} height={9} fill="#581C87" />
          <g className="anc-wl-anim-pulse">
            <rect x={12} y={14} width={3} height={6} fill={crystal} />
            <rect x={15} y={13} width={3} height={8} fill="#E9D5FF" />
            <rect x={18} y={15} width={2} height={5} fill={crystal} />
            <rect x={16} y={15} width={2} height={3} fill="#FFFFFF" />
          </g>
        </>
      );
    }

    case "echo_bell_stone": {
      const chime = accent || "#93C5FD";
      return (
        <>
          <GroundShadow x={7} y={26} w={18} h={4} />
          {/* Pedestal plinth */}
          <rect x={9} y={22} width={14} height={5} fill={INK} />
          <rect x={10} y={23} width={12} height={3} fill="#504275" />
          {/* Hollow crescent resonance stone */}
          <rect x={9} y={7} width={14} height={16} fill={INK} />
          <rect x={11} y={5} width={10} height={3} fill={INK} />
          <rect x={10} y={8} width={12} height={14} fill="#6F5FA1" />
          <rect x={12} y={6} width={8} height={3} fill="#9384C4" />
          {/* Hollow sound aperture */}
          <rect x={13} y={11} width={6} height={8} fill={INK} />
          <g className="anc-wl-anim-pulse">
            <rect x={14} y={12} width={4} height={6} fill={chime} />
            <rect x={15} y={13} width={2} height={4} fill="#FFFFFF" />
            <rect x={6} y={13} width={2} height={4} fill={chime} opacity="0.7" />
            <rect x={24} y={13} width={2} height={4} fill={chime} opacity="0.7" />
          </g>
        </>
      );
    }

    case "luminous_root_bridge": {
      const sap = accent || "#5EEAD4";
      return (
        <>
          <GroundShadow x={3} y={24} w={26} h={5} />
          {/* Intertwined pale cavern root arch */}
          <rect x={3} y={16} width={26} height={8} fill={INK} />
          <rect x={7} y={12} width={18} height={6} fill={INK} />
          {/* Hollow dark span beneath arch */}
          <rect x={9} y={20} width={14} height={5} fill="#1E172E" />
          {/* Pale woody root weave */}
          <rect x={4} y={17} width={6} height={6} fill="#6B5A87" />
          <rect x={22} y={17} width={6} height={6} fill="#574770" />
          <rect x={8} y={13} width={16} height={5} fill="#8C7AA8" />
          <rect x={6} y={16} width={20} height={3} fill="#B3A3CC" />
          {/* Glowing cyan sap veins */}
          <g className="anc-wl-anim-pulse">
            <rect x={6} y={18} width={5} height={2} fill={sap} />
            <rect x={12} y={15} width={8} height={2} fill={sap} />
            <rect x={14} y={15} width={4} height={1} fill="#FFFFFF" />
            <rect x={21} y={18} width={5} height={2} fill={sap} />
          </g>
        </>
      );
    }

    default: {
      const _exhaustive: never = kind;
      return _exhaustive;
    }
  }
}

export function WorldLandmarkSprite({ kind, accent, label, className }: WorldLandmarkSpriteProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className ? `anc-wl-svg ${className}` : "anc-wl-svg"}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-landmark-sprite={kind}
    >
      {label ? <title>{label}</title> : null}
      {renderLandmarkArt(kind, accent)}
    </svg>
  );
}

export interface WorldLandmarkLayerProps {
  regionId: RegionBiomeId | string;
  mapX: number;
  mapY: number;
  playerX?: number;
  playerY?: number;
  /** Optional explicit spec override (takes precedence over registry fallback). */
  atmosphere?: MapAtmosphereSpec;
  /**
   * Optional Season 1 Seed server-supplied landmark placements (docs/design/season-seed.md §5).
   * Strictly overrides practice-world coordinates when provided.
   */
  serverLandmarks?: readonly MapLandmarkPlacement[] | null;
  /** Optional Season 1 Seed server-supplied atmosphere override. */
  serverAtmosphere?: ServerMapAtmosphere | null;
  /** Optional explicit source tag when `atmosphere` was pre-resolved by the caller. */
  landmarkSource?: LandmarkDataSource;
  className?: string;
}

export function WorldLandmarkLayer({
  regionId,
  mapX,
  mapY,
  playerX,
  playerY,
  atmosphere,
  serverLandmarks,
  serverAtmosphere,
  landmarkSource,
  className,
}: WorldLandmarkLayerProps) {
  useWorldLandmarkStyles();
  const resolved = atmosphere
    ? { atmosphere, landmarkSource: landmarkSource ?? (serverLandmarks !== undefined ? "server" : "practice") }
    : resolveMapAtmosphere({ regionId, mapX, mapY, serverLandmarks, serverAtmosphere });
  if (!resolved) return null;
  const { atmosphere: spec, landmarkSource: source } = resolved;

  return (
    <div
      className={className ? `anc-wl-layer ${className}` : "anc-wl-layer"}
      data-world-landmarks={`${spec.regionId}:${spec.mapX},${spec.mapY}`}
      data-landmark-source={source}
      aria-hidden="true"
    >
      {spec.landmarks.map((lm) => {
        const underPlayer = playerX === lm.x && playerY === lm.y;
        const cellStyle: CSSProperties = {
          gridColumn: lm.x + 1,
          gridRow: lm.y + 1,
        };
        const spriteStyle: CSSProperties | undefined =
          lm.scale !== undefined && lm.scale !== 1 ? { transform: `scale(${lm.scale})` } : undefined;
        return (
          <div
            key={`${lm.x},${lm.y}:${lm.kind}`}
            className={underPlayer ? "anc-wl-cell anc-wl-cell--under-player" : "anc-wl-cell"}
            style={cellStyle}
            data-landmark-kind={lm.kind}
            data-landmark-label={lm.label}
            data-x={lm.x}
            data-y={lm.y}
            data-under-player={underPlayer ? "true" : "false"}
          >
            <div className="anc-wl-sprite-wrap" style={spriteStyle}>
              <WorldLandmarkSprite kind={lm.kind} accent={lm.accent} label={lm.label} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface ParticleSeed {
  left: number;
  top: number;
  dur: number;
  delay: number;
}

const PARTICLE_SEEDS: Record<AmbientParticleKind, readonly ParticleSeed[]> = {
  sea_petals: [
    { left: 8, top: 10, dur: 9.2, delay: -1.1 },
    { left: 24, top: 4, dur: 10.5, delay: -4.2 },
    { left: 42, top: 18, dur: 8.8, delay: -2.6 },
    { left: 58, top: 8, dur: 11.2, delay: -6.4 },
    { left: 74, top: 14, dur: 9.6, delay: -3.5 },
    { left: 16, top: 42, dur: 10.1, delay: -5.1 },
    { left: 50, top: 48, dur: 8.9, delay: -0.7 },
    { left: 82, top: 38, dur: 10.8, delay: -7.2 },
    { left: 32, top: 68, dur: 9.4, delay: -2.9 },
    { left: 68, top: 64, dur: 10.3, delay: -4.8 },
  ],
  gull_shadows: [
    { left: 10, top: 18, dur: 14.5, delay: -2.0 },
    { left: 36, top: 34, dur: 16.0, delay: -8.5 },
    { left: 18, top: 62, dur: 15.2, delay: -5.4 },
    { left: 54, top: 22, dur: 13.8, delay: -11.2 },
    { left: 44, top: 76, dur: 16.4, delay: -3.6 },
  ],
  mist_wisps: [
    { left: 6, top: 16, dur: 13.5, delay: -2.2 },
    { left: 48, top: 24, dur: 15.0, delay: -7.1 },
    { left: 18, top: 52, dur: 14.2, delay: -4.4 },
    { left: 64, top: 60, dur: 12.8, delay: -9.3 },
    { left: 28, top: 82, dur: 15.6, delay: -1.6 },
    { left: 72, top: 84, dur: 13.9, delay: -6.0 },
  ],
  rising_embers: [
    { left: 12, top: 78, dur: 7.4, delay: -1.2 },
    { left: 26, top: 88, dur: 8.2, delay: -4.5 },
    { left: 38, top: 72, dur: 6.8, delay: -2.7 },
    { left: 52, top: 84, dur: 7.9, delay: -5.8 },
    { left: 66, top: 76, dur: 7.1, delay: -0.9 },
    { left: 80, top: 86, dur: 8.5, delay: -3.4 },
    { left: 20, top: 48, dur: 7.6, delay: -6.1 },
    { left: 46, top: 52, dur: 6.9, delay: -2.1 },
    { left: 72, top: 44, dur: 8.1, delay: -4.9 },
    { left: 88, top: 62, dur: 7.3, delay: -1.8 },
  ],
  ash_drift: [
    { left: 8, top: 12, dur: 10.4, delay: -1.5 },
    { left: 28, top: 22, dur: 11.6, delay: -5.2 },
    { left: 46, top: 14, dur: 9.8, delay: -3.1 },
    { left: 66, top: 28, dur: 10.9, delay: -7.6 },
    { left: 82, top: 18, dur: 11.2, delay: -2.4 },
    { left: 18, top: 54, dur: 10.1, delay: -6.3 },
    { left: 54, top: 58, dur: 9.5, delay: -0.8 },
    { left: 76, top: 66, dur: 11.4, delay: -4.7 },
    { left: 34, top: 80, dur: 10.7, delay: -8.1 },
  ],
  heat_shimmer: [
    { left: 10, top: 28, dur: 6.8, delay: -1.4 },
    { left: 52, top: 22, dur: 7.4, delay: -4.2 },
    { left: 22, top: 56, dur: 6.4, delay: -2.8 },
    { left: 64, top: 52, dur: 7.1, delay: -5.1 },
    { left: 16, top: 82, dur: 6.9, delay: -0.9 },
    { left: 58, top: 78, dur: 7.6, delay: -3.5 },
  ],
  spore_fireflies: [
    { left: 14, top: 22, dur: 8.6, delay: -1.3 },
    { left: 34, top: 16, dur: 9.4, delay: -4.8 },
    { left: 58, top: 26, dur: 8.2, delay: -2.4 },
    { left: 78, top: 20, dur: 9.1, delay: -6.2 },
    { left: 22, top: 54, dur: 8.8, delay: -3.7 },
    { left: 48, top: 48, dur: 9.6, delay: -0.6 },
    { left: 72, top: 58, dur: 8.4, delay: -5.4 },
    { left: 30, top: 80, dur: 9.2, delay: -7.1 },
    { left: 64, top: 82, dur: 8.5, delay: -2.9 },
  ],
  crystal_motes: [
    { left: 12, top: 18, dur: 7.2, delay: -0.9 },
    { left: 30, top: 32, dur: 8.0, delay: -3.8 },
    { left: 48, top: 14, dur: 6.8, delay: -5.2 },
    { left: 68, top: 28, dur: 7.6, delay: -1.7 },
    { left: 84, top: 22, dur: 7.9, delay: -4.5 },
    { left: 20, top: 62, dur: 7.1, delay: -2.6 },
    { left: 52, top: 64, dur: 8.2, delay: -6.1 },
    { left: 76, top: 70, dur: 6.9, delay: -3.3 },
    { left: 38, top: 84, dur: 7.5, delay: -0.4 },
  ],
  cavern_droplets: [
    { left: 12, top: 8, dur: 4.5, delay: -0.8 },
    { left: 26, top: 14, dur: 5.1, delay: -2.4 },
    { left: 42, top: 6, dur: 4.3, delay: -3.7 },
    { left: 58, top: 12, dur: 4.9, delay: -1.5 },
    { left: 74, top: 10, dur: 4.6, delay: -2.9 },
    { left: 86, top: 16, dur: 5.2, delay: -0.3 },
    { left: 20, top: 44, dur: 4.8, delay: -1.9 },
    { left: 50, top: 40, dur: 4.4, delay: -3.2 },
    { left: 68, top: 48, dur: 5.0, delay: -0.6 },
  ],
};

export interface WorldAmbientLayerProps {
  ambient: AmbientParticleKind;
  tintOverlay: string;
  className?: string;
}

export function WorldAmbientLayer({ ambient, tintOverlay, className }: WorldAmbientLayerProps) {
  useWorldLandmarkStyles();
  const seeds = PARTICLE_SEEDS[ambient];
  const tintStyle: CSSProperties = {
    background: `radial-gradient(ellipse at 50% 48%, transparent 32%, ${tintOverlay} 100%), linear-gradient(180deg, ${tintOverlay} 0%, transparent 52%, ${tintOverlay} 100%)`,
  };

  return (
    <div
      className={className ? `anc-wl-ambient ${className}` : "anc-wl-ambient"}
      data-world-ambient={ambient}
      aria-hidden="true"
    >
      <div className="anc-wl-ambient__tint" style={tintStyle} />
      <div className="anc-wl-ambient__field">
        {seeds.map((p, idx) => {
          const style = {
            left: `${p.left}%`,
            top: `${p.top}%`,
            "--anc-p-dur": `${p.dur}s`,
            "--anc-p-delay": `${p.delay}s`,
          } as CSSProperties;
          return <span key={idx} className={`anc-wl-particle anc-wl-particle--${ambient}`} style={style} />;
        })}
      </div>
    </div>
  );
}

function SectorCrest({ regionId }: { regionId: RegionBiomeId }) {
  if (regionId === "region-2") {
    return (
      <svg viewBox="0 0 12 12" width={12} height={12} className="anc-wl-svg" aria-hidden="true">
        <rect x={4} y={2} width={4} height={8} fill={INK} />
        <rect x={2} y={5} width={8} height={5} fill={INK} />
        <rect x={3} y={6} width={6} height={3} fill="#B5402F" />
        <rect x={5} y={3} width={2} height={6} fill="#F2B33D" />
        <rect x={5} y={6} width={2} height={2} fill="#FFE17D" />
      </svg>
    );
  }
  if (regionId === "locked-region") {
    return (
      <svg viewBox="0 0 12 12" width={12} height={12} className="anc-wl-svg" aria-hidden="true">
        <rect x={4} y={1} width={4} height={10} fill={INK} />
        <rect x={2} y={4} width={8} height={4} fill={INK} />
        <rect x={5} y={2} width={2} height={8} fill="#67E8F9" />
        <rect x={3} y={5} width={6} height={2} fill="#A78BFA" />
        <rect x={5} y={5} width={2} height={2} fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} className="anc-wl-svg" aria-hidden="true">
      <rect x={3} y={2} width={6} height={6} fill={INK} />
      <rect x={4} y={3} width={4} height={4} fill="#F2B33D" />
      <rect x={5} y={4} width={2} height={2} fill="#FFE17D" />
      <rect x={2} y={8} width={8} height={3} fill={INK} />
      <rect x={3} y={9} width={6} height={1} fill="#286C8A" />
    </svg>
  );
}

export interface MapSectorTagProps {
  atmosphere: MapAtmosphereSpec;
  className?: string;
}

export function MapSectorTag({ atmosphere, className }: MapSectorTagProps) {
  useWorldLandmarkStyles();
  const sectorName = atmosphere.sectorName.trim();
  if (!sectorName) return null;
  const subtitle = atmosphere.subtitle.trim();
  const baseClass = `anc-wl-sector-tag anc-wl-sector-tag--${atmosphere.regionId}`;
  return (
    <div
      className={className ? `${baseClass} ${className}` : baseClass}
      data-sector-tag={`${atmosphere.regionId}:${atmosphere.mapX},${atmosphere.mapY}`}
      title={subtitle || undefined}
      aria-label={subtitle ? `${sectorName}. ${subtitle}` : sectorName}
      tabIndex={0}
    >
      <span className="anc-wl-sector-tag__crest">
        <SectorCrest regionId={atmosphere.regionId} />
      </span>
      <span className="anc-wl-sector-tag__name">{sectorName}</span>
      {subtitle && (
        <span className="anc-wl-sector-tag__tip" role="tooltip">
          {subtitle}
        </span>
      )}
    </div>
  );
}

export interface WorldLandmarkOverlayProps {
  regionId: RegionBiomeId | string;
  mapX: number;
  mapY: number;
  playerX?: number;
  playerY?: number;
  atmosphere?: MapAtmosphereSpec;
  /**
   * Optional Season 1 Seed server-supplied landmark placements (docs/design/season-seed.md §5).
   * Strictly overrides practice-world coordinates whenever supplied by the server.
   */
  serverLandmarks?: readonly MapLandmarkPlacement[] | null;
  /** Optional Season 1 Seed server-supplied atmosphere override. */
  serverAtmosphere?: ServerMapAtmosphere | null;
  /** Optional explicit source tag when `atmosphere` was pre-resolved by the caller. */
  landmarkSource?: LandmarkDataSource;
}

/**
 * Convenience combined overlay dropping both environmental landmarks and ambient atmosphere cleanly over any 15x15 map.
 * Season 1 Seed contract: server-supplied placements (`serverLandmarks` / `serverAtmosphere.landmarks`) always take
 * precedence; practice-world coordinates from `lookupMapAtmosphere` are used strictly as fallback.
 */
export function WorldLandmarkOverlay({
  regionId,
  mapX,
  mapY,
  playerX,
  playerY,
  atmosphere,
  serverLandmarks,
  serverAtmosphere,
  landmarkSource,
}: WorldLandmarkOverlayProps) {
  const resolved = atmosphere
    ? { atmosphere, landmarkSource: landmarkSource ?? (serverLandmarks !== undefined ? "server" : "practice") }
    : resolveMapAtmosphere({ regionId, mapX, mapY, serverLandmarks, serverAtmosphere });
  if (!resolved) return null;
  const { atmosphere: spec, landmarkSource: source } = resolved;
  return (
    <>
      <WorldLandmarkLayer
        regionId={spec.regionId}
        mapX={spec.mapX}
        mapY={spec.mapY}
        playerX={playerX}
        playerY={playerY}
        atmosphere={spec}
        landmarkSource={source}
      />
      <WorldAmbientLayer ambient={spec.ambient} tintOverlay={spec.tintOverlay} />
    </>
  );
}
