// condensed caps (Archivo 800 at 68% width) run ~0.56em per glyph
const GLYPH_EM = 0.56;

/**
 * Font size for a poster title sized to its container (needs `container-type: inline-size` on a
 * parent): the longest word must fit on one line and the whole title in at most `maxLines`.
 */
export function heroTitleSize(title: string, maxRem = 9, maxLines = 3): string {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length), 4);
  const ems = Math.max(longestWord, title.length / maxLines) * GLYPH_EM;
  return `min(${maxRem}rem, calc(100cqi / ${ems.toFixed(2)}))`;
}
