export type ValidationType = "sprite" | "body" | "part" | "card";
export type ValidationKind = ValidationType;
export type ChromaMode = "green" | "magenta" | "none";
export type ChromaKeyColor = "green" | "magenta";
export type RootClassId = "emberoth" | "gravorn" | "thalune" | "zephyrn" | "noctharn" | "briaroth";

export interface AllowedSize {
  readonly width: number;
  readonly height: number;
}

export interface ValidationCheck {
  id: string;
  passed: boolean;
  detail: string;
}

export interface ValidationMetrics {
  bytes: number;
  sizeKB: number;
  width: number | null;
  height: number | null;
  colorType: number | null;
  hasAlpha: boolean | null;
  borderTransparencyPct: number | null;
  opaqueFillPct: number | null;
  transparentHoles: number | null;
  chromaLeakPixels: number | null;
  chromaLeakPct: number | null;
  darkInkPixels: number | null;
  darkInkPct: number | null;
  lumaStdDev: number | null;
}

export interface ValidationResult {
  label: string;
  type: ValidationType;
  kind: ValidationType;
  chroma: ChromaMode;
  passed: boolean;
  failedChecks: string[];
  checks: ValidationCheck[];
  metrics: ValidationMetrics;
}

export interface ValidationReport {
  passed: boolean;
  totalCount: number;
  passedCount: number;
  failedCount: number;
  results: ValidationResult[];
}

export interface ValidateOptions {
  type?: ValidationType;
  kind?: ValidationType;
  chroma?: ChromaMode;
  classId?: RootClassId | string;
  allowedSizes?: readonly AllowedSize[];
  maxBytes?: number;
  label?: string;
}

export interface DecodedPng {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  hasAlpha: boolean;
  rgba: Uint8Array;
}

export interface ExtractedChromaRgba {
  rgba: Uint8Array;
  clearedPixels: number;
  despilledPixels: number;
}

export const CLASS_CHROMA_KEY: Readonly<Record<RootClassId, ChromaKeyColor>>;

export const DEFAULT_THRESHOLDS: {
  readonly spriteSizes: readonly AllowedSize[];
  readonly bodySize: AllowedSize;
  readonly partSize: AllowedSize;
  readonly cardSize: AllowedSize;
  readonly maxBytes: number;
  readonly cardMaxBytes: number;
  readonly borderWidthPx: number;
  readonly transparentAlphaMax: number;
  readonly minBorderTransparency: number;
  readonly minOpaqueFill: number;
  readonly maxOpaqueFill: number;
  readonly chromaAlphaMin: number;
  readonly chromaPrimaryMin: number;
  readonly chromaOtherMax: number;
  readonly chromaDespillMin: number;
  readonly chromaDespillBalanceMax: number;
  readonly maxChromaLeakRatio: number;
  readonly inkAlphaMin: number;
  readonly inkLuminanceMax: number;
  readonly minDarkInkPixels: number;
  readonly minDarkInkRatio: number;
  readonly cardMinLumaStdDev: number;
};

export function isChromaGreenPixel(r: number, g: number, b: number): boolean;
export function isChromaMagentaPixel(r: number, g: number, b: number): boolean;
export function isChromaKeyPixel(r: number, g: number, b: number, chroma: string): boolean;
export function resolveChromaMode(
  type: ValidationType,
  chroma?: string | null,
  classId?: string | null,
): ChromaMode;
export function extractChromaKeyRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
  chroma: ChromaKeyColor,
): ExtractedChromaRgba;
export function crc32(buf: Uint8Array): number;
export function parseSizeList(spec: string): AllowedSize[];
export function decodePngBuffer(input: Uint8Array | Buffer): DecodedPng;
export function validatePngBuffer(input: Uint8Array | Buffer, options?: ValidateOptions): ValidationResult;
export function validatePngFile(filePath: string, options?: ValidateOptions): ValidationResult;
export function validateTargets(targets: readonly string[], options?: ValidateOptions): ValidationReport;
export function parseArgs(argv: readonly string[]): {
  targets: string[];
  type: ValidationType;
  kind: ValidationType;
  chroma: ChromaMode | null;
  classId: RootClassId | null;
  allowedSizes: AllowedSize[] | null;
  maxBytes: number | null;
  json: boolean;
  sealed: boolean;
  help: boolean;
};
