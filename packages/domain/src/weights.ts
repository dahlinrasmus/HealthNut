/**
 * Fixed weights per dl and per piece, used to count amounts given in volume or
 * pieces. Nobody can edit them in the app. A food that is not listed stays
 * uncounted; nothing is guessed.
 *
 * Values are copied from Livsmedelsverket (the Swedish Food Agency), PM 2024,
 * Volymvikter, viktförändringsfaktorer och avfall, tables 5-13 ("pm").
 *
 * The rest come from USDA FoodData Central, SR Legacy 2018-04 (CC0, "usda").
 * Per dl is the gram weight of the US measure divided by its volume (cup
 * 236.59 ml, teaspoon 4.93 ml). The number in each comment is the FDC id.
 * These describe American foods, so local products can differ somewhat. */

export interface VolumeWeight {
  gPerDl: number;
  source: "pm" | "usda";
}

/** [pattern matched against the start of the name, grams per dl, source, words that rule it out] */
type Entry = [string, number, VolumeWeight["source"], RegExp?];

const TABLE: Entry[] = [
  ["vetemjöl", 56, "pm", /fullkorn/],
  ["havregryn", 39, "pm"],
  ["müsli", 46, "pm"],
  ["granola", 51, "pm"],
  ["cornflakes", 13, "pm"],
  ["lättmjölk", 98, "pm", /pulver/],
  ["mellanmjölk", 99, "pm", /pulver/],
  ["standardmjölk", 99, "pm", /pulver/],
  ["mjölk", 99, "pm", /pulver|kondenserad|choklad/],
  ["filmjölk", 110, "pm"],
  ["vispgrädde", 103, "pm", /vispad(?![a-zåäö])/],
  ["(crème|creme) fraiche (lätt|light)", 98, "pm"],
  ["(crème|creme) fraiche", 95, "pm", /lätt|light/],
  ["grekisk yoghurt", 108, "pm"],
  ["turkisk yoghurt", 105, "pm"],
  ["havredryck", 99, "pm"],
  ["sojadryck", 98, "pm"],
  ["mandeldryck", 97, "pm"],
  ["pesto", 99, "pm"],
  ["hummus", 100, "pm"],
  ["tahini", 100, "pm"],
  ["lingonsylt", 107, "pm"],
  ["äppelmos", 106, "pm"],
];

const COOKED = /(?<!o)kokt/;

const USDA_VOLUME: Entry[] = [
  ["strösocker|socker", 85, "usda", /bit|vanilj|pärl/], // 169655
  ["florsocker", 51, "usda"], // 169656
  ["honung", 143, "usda"], // 169640
  ["olivolja", 91, "usda"], // 171413
  ["rapsolja|matolja|majsolja", 92, "usda"], // 172336, 171029
  ["smör", 96, "usda", /raps|blandning/], // 173410
  ["(jasmin|basmati)?ris", 78, "usda", /(?<!o)kokt|gröt|mjöl/], // 169756
  ["snabbmakaroner|makaroner", 52, "usda", /(?<!o)kokt|stuvade|sås/], // 169736
  ["penne", 40, "usda", COOKED], // 169736
  ["spagetti|spaghetti", 38, "usda", /(?<!o)kokt|sås/], // 169736
  ["rågmjöl", 54, "usda"], // 168885
  ["majsstärkelse|maizena", 54, "usda"], // 169698
  ["kakao", 36, "usda", /dryck|mjölk/], // 169593
  ["salt", 123, "usda", /flingor|grov/], // 173468
  ["bakpulver|bikarbonat", 93, "usda"], // 172804, 175040
  ["linser", 81, "usda", /(?<!o)kokt|konserv/], // 172420
  ["mandel", 60, "usda", /massa|spån|hackad|mald/], // 170567
  ["tomatpuré", 111, "usda"], // 170459
  ["sojasås", 108, "usda"], // 174277
  ["majonnäs", 93, "usda", /lätt/], // 171009
  ["senap", 105, "usda", /pulver|frö/], // 172234
];

const FRESH = /pulver|torkad|konserv|krossad|frys|inlagd|stekt|rostad|juice|saft|mos|puré|sylt|soppa|sås|chips/;

/** [start of the name, grams per piece (edible part), words that rule it out] */
const PIECES: [string, number, RegExp?][] = [
  ["ägg", 50, /pulver|röra/], // 171287, large
  ["äggula", 17], // 172184
  ["äggvita", 33, /pulver/], // 172183
  ["gul lök|röd lök|rödlök|lök", 110, FRESH], // 170000, medium
  ["morot", 61, FRESH], // 170393, medium
  ["vitlöksklyfta", 3, FRESH], // 169230
  ["banan", 118, FRESH], // 173944, medium
  ["äpple", 182, FRESH], // 171688, medium
  ["päron", 178, FRESH], // 169118, medium
  ["apelsin", 131, FRESH], // 169097
  ["citron", 58, FRESH], // 167746, without peel
  ["tomat", 123, FRESH], // 170457, medium
  ["gurka", 301, FRESH], // 168409
  ["paprika", 119, FRESH], // 170108, medium
];

// A word ends where no Swedish letter follows, so "mjölk" does not match "mjölkchoklad".
const startsWith = (start: string) => new RegExp(`^(${start})(?![a-zåäöé])`);

// Swedish values come first, so they win over American ones.
const volumes = [...TABLE, ...USDA_VOLUME].map(([start, gPerDl, source, unless]) => ({
  pattern: startsWith(start),
  gPerDl,
  source,
  unless,
}));
const pieces = PIECES.map(([start, gPerPiece, unless]) => ({ pattern: startsWith(start), gPerPiece, unless }));

function find<T extends { pattern: RegExp; unless: RegExp | undefined }>(list: T[], name: string): T | undefined {
  const text = name.trim().toLocaleLowerCase("sv");
  return list.find((p) => p.pattern.test(text) && !p.unless?.test(text));
}

export function volumeWeightOf(name: string): VolumeWeight | undefined {
  const hit = find(volumes, name);
  return hit && { gPerDl: hit.gPerDl, source: hit.source };
}

export function pieceWeightOf(name: string): { gPerPiece: number; source: "usda" } | undefined {
  const hit = find(pieces, name);
  return hit && { gPerPiece: hit.gPerPiece, source: "usda" };
}

/** The fixed weights in the form the conversion uses. */
export function weightsFor(name: string): { densityGPerMl?: number; pieceWeightG?: number } {
  const volume = volumeWeightOf(name);
  const piece = pieceWeightOf(name);
  return {
    ...(volume && { densityGPerMl: volume.gPerDl / 100 }),
    ...(piece && { pieceWeightG: piece.gPerPiece }),
  };
}
