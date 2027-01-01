/**
 * Fixed weights per dl, used to count amounts given in volume. Nobody can edit
 * them in the app. A food that is not listed stays uncounted; nothing is guessed.
 *
 * Values are copied from Livsmedelsverket (the Swedish Food Agency):
 * - "pm": PM 2024, Volymvikter, viktförändringsfaktorer och avfall, tables 5-13
 * - "guide": Nyckel till Portionsguide, 2009
 */

export interface VolumeWeight {
  gPerDl: number;
  source: "pm" | "guide";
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
  ["smör", 95, "guide", /raps|blandning/],
  ["(bords|lätt)?margarin", 95, "guide", /flytande/],
  ["jordnötssmör", 110, "guide"],
];

// A word ends where no Swedish letter follows, so "smör" does not match "smörgås".
const patterns = TABLE.map(([start, gPerDl, source, unless]) => ({
  pattern: new RegExp(`^(${start})(?![a-zåäöé])`),
  gPerDl,
  source,
  unless,
}));

export function volumeWeightOf(name: string): VolumeWeight | undefined {
  const text = name.trim().toLocaleLowerCase("sv");
  const hit = patterns.find((p) => p.pattern.test(text) && !p.unless?.test(text));
  return hit && { gPerDl: hit.gPerDl, source: hit.source };
}

/** The fixed weights in the form the conversion uses. */
export function weightsFor(name: string): { densityGPerMl?: number } {
  const found = volumeWeightOf(name);
  return found ? { densityGPerMl: found.gPerDl / 100 } : {};
}
