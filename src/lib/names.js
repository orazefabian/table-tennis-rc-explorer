// Name matching shared by the API's search filter and the search page, so both
// agree on which spellings count as the same name.

const stripMarks = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

/** "Köchl" → "kochl": letters without their accents. */
export const plain = stripMarks;

/** "Köchl" → "koechl": umlauts written out the German way, other accents dropped. */
export const spelledOut = (s) =>
  stripMarks(String(s || '').toLowerCase().normalize('NFC').replace(/[äöü]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue' })[c]));

/** The spellings a typed word can stand for, without duplicates. */
function spellings(s) {
  return [...new Set([plain(s), spelledOut(s)])];
}

/** True when `word` appears in `name`, whichever way either writes its umlauts. */
export function nameContains(name, word) {
  const names = spellings(name);
  return spellings(word).some((w) => names.some((n) => n.includes(w)));
}

/** True when two single words are the same name. */
export function sameWord(a, b) {
  const bs = spellings(b);
  return spellings(a).some((x) => bs.includes(x));
}

/**
 * The words to send to Ratings Central for one typed word. Its search ignores
 * accents but does not know "oe" for "ö", so "Koechl" must also be asked for as
 * "kochl", and "Köchl" as "koechl" for players registered that way. The "ue" in
 * "Bauer", "Neuer" or "Quendler" is not an umlaut.
 */
export function searchVariants(word) {
  const collapsed = plain(word).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/(?<![aeq])ue/g, 'u');
  const variants = [word];
  for (const v of [collapsed, spelledOut(word)]) {
    if (v && !variants.some((x) => plain(x) === v)) variants.push(v);
  }
  return variants;
}
