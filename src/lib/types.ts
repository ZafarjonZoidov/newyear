export type AspectRatio = "16_9" | "9_16" | "1_1";

export interface Dimensions {
  width: number;
  height: number;
  label: string;
}

export const ASPECT_DIMENSIONS: Record<AspectRatio, Dimensions> = {
  "16_9": { width: 1920, height: 1080, label: "16:9 — Keng ekran" },
  "9_16": { width: 1080, height: 1920, label: "9:16 — TikTok / Reels" },
  "1_1": { width: 1080, height: 1080, label: "1:1 — Kvadrat" },
};

export const DURATION = 36; // seconds

export function sizeToAspect(s: string | null): AspectRatio {
  if (s === "16_9" || s === "9_16" || s === "1_1") return s;
  return "9_16";
}

export function sizeLabel(size: string) {
  return size.replace("_", "x");
}
