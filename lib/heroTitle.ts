// condensed caps (Archivo 800 at 68% width) run ~0.56em per glyph
const GLYPH_EM = 0.56;
// floor: never size for more than this many glyphs per line, so very long titles wrap onto extra
// lines (and unbroken words break, via overflow-wrap on the title) instead of shrinking to a caption
const MAX_GLYPHS_PER_LINE = 14;

/**
 * Font size for a poster title sized to its container (needs `container-type: inline-size` on a
 * parent): the longest word must fit on one line and the whole title in at most `maxLines`.
 */
export function heroTitleSize(title: string, maxRem = 9, maxLines = 3): string {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length), 4);
  const ems = Math.min(Math.max(longestWord, title.length / maxLines), MAX_GLYPHS_PER_LINE) * GLYPH_EM;
  return `min(${maxRem}rem, calc(100cqi / ${ems.toFixed(2)}))`;
}
