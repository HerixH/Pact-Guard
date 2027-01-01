import type { Hex } from "viem";

const DEFAULT_BUILDER_CODE = "bc_9rpjt0oe";
const ERC_8021_MARKER = "80218021802180218021802180218021";

export const BASE_BUILDER_CODE = process.env.NEXT_PUBLIC_BASE_BUILDER_CODE?.trim() || DEFAULT_BUILDER_CODE;

export function encodeBuilderCodeSuffix(code: string): Hex | undefined {
  const clean = code.trim();
  if (!clean || clean.length > 255) return undefined;
  let hex = "";
  for (let i = 0; i < clean.length; i++) {
    const byte = clean.charCodeAt(i);
    if (byte < 0x20 || byte > 0x7e) return undefined;
    hex += byte.toString(16).padStart(2, "0");
  }
  const lengthHex = clean.length.toString(16).padStart(2, "0");
  return `0x${hex}${lengthHex}00${ERC_8021_MARKER}`;
}

export const BASE_DATA_SUFFIX = encodeBuilderCodeSuffix(BASE_BUILDER_CODE);
