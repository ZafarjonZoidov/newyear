"use client";

export type FontGlyph = string[]; // 7 rows of 5 chars

// 5x7 bitmap font. '#' = filled cell.
export const FONT5X7: Record<string, FontGlyph> = {
  " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
  "A": [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  "B": ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  "C": [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
  "D": ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  "E": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  "F": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  "G": [" ### ", "#   #", "#    ", "#  ##", "#   #", "#   #", " ### "],
  "H": ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  "I": [" ### ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  "J": ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
  "K": ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  "L": ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  "M": ["#   #", "## ##", "# # #", "#   #", "#   #", "#   #", "#   #"],
  "N": ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"],
  "O": [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  "P": ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  "Q": [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
  "R": ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  "S": [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  "T": ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  "U": ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  "V": ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  "W": ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
  "X": ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  "Y": ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
  "Z": ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  "0": [" ### ", "#  ##", "# # #", "# # #", "# # #", "##  #", " ### "],
  "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "3": ["#### ", "    #", "    #", " ### ", "    #", "    #", "#### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "5": ["#####", "#    ", "#    ", "#### ", "    #", "    #", "#### "],
  "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
  "7": ["#####", "    #", "   # ", "  #  ", " #   ", " #   ", " #   "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
  "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
  "'": ["  #  ", "  #  ", "     ", "     ", "     ", "     ", "     "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  ", "     "],
  "-": ["     ", "     ", "     ", "#####", "     ", "     ", "     "],
  ".": ["     ", "     ", "     ", "     ", "     ", "  #  ", "     "],
};

export function normalizeText(s: string): string {
  return s.toUpperCase();
}

export function measureAsciiText(text: string, scale: number, gap = 1): number {
  const t = normalizeText(text);
  let w = 0;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    const g = FONT5X7[ch] || FONT5X7["?"] || FONT5X7[" "];
    w += 5 * scale + gap * scale;
    if (ch === " ") w += 2 * scale;
  }
  return w;
}

export function fitScale(text: string, maxW: number, maxScale: number): number {
  let s = Math.floor(maxScale);
  while (s > 2 && measureAsciiText(text, s) > maxW) s--;
  return Math.max(2, s);
}

export function drawAsciiText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  scale: number,
  t: number,
  progress: number,
  baseColorFn: (ci: number, r: number, c: number, t: number) => string,
  chars: string[] = ["@", "#", "*", "+"],
  align: "center" | "left" = "center"
) {
  const str = normalizeText(text);
  // total glyphs for reveal
  let totalGlyphs = 0;
  const glyphPositions: { ci: number; r: number; c: number; x: number; y: number }[] = [];
  // first pass measure
  const gap = 1;
  const charW = 5 * scale + gap * scale;
  const spaceW = charW + 2 * scale;
  let totalW = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    totalW += ch === " " ? spaceW : charW;
  }
  const x0 = align === "center" ? centerX - totalW / 2 : centerX;
  const y0 = centerY - (7 * scale * 1.55) / 2;
  let cx = x0;
  for (let ci = 0; ci < str.length; ci++) {
    const ch = str[ci];
    const g = FONT5X7[ch] || FONT5X7["?"] || FONT5X7[" "];
    if (ch === " ") { cx += spaceW; continue; }
    for (let r = 0; r < 7; r++) {
      const row = g[r] || "     ";
      for (let c = 0; c < 5; c++) {
        if (row[c] === "#") {
          glyphPositions.push({ ci, r, c, x: cx + c * scale, y: y0 + r * scale * 1.55 });
          totalGlyphs++;
        }
      }
    }
    cx += charW;
  }
  const revealCount = Math.floor(progress * totalGlyphs);
  // draw revealed glyphs
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  for (let i = 0; i < revealCount && i < glyphPositions.length; i++) {
    const gp = glyphPositions[i];
    // per-glyph shimmer
    const phase = t * 2.6 + gp.ci * 0.7 + gp.r * 0.35 + gp.c * 0.25;
    const shimmer = 0.72 + 0.28 * Math.sin(phase);
    const color = baseColorFn(gp.ci, gp.r, gp.c, t);
    // apply shimmer by adjusting alpha via color? color is rgb string; we'll set globalAlpha per glyph via fillStyle alpha? 
    ctx.globalAlpha = Math.min(1, 0.55 + 0.45 * shimmer) * (progress > 0.99 ? 1 : 0.95);
    ctx.fillStyle = color;
    const charIdx = (gp.ci * 7 + gp.r + gp.c) % chars.length;
    ctx.font = `bold ${Math.max(6, scale * 1.6)}px monospace`;
    ctx.fillText(chars[charIdx], gp.x, gp.y);
  }
  ctx.globalAlpha = 1;
}
