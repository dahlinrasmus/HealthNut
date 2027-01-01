/**
 * Reads the text of Swedish grocery receipts (ICA and Willys PDF receipts).
 * Only lines with a known shape become items; nothing is guessed from other
 * text. The result is a suggestion that a person must review.
 */

export interface ReceiptItem {
  name: string;
  quantity: number;
  unit: "g" | "ml" | "st";
  location: "fridge" | "freezer" | "pantry";
  /** False for things that are not food, such as carrier bags. */
  food: boolean;
  /** The name exactly as printed, used to remember corrections. */
  printed: string;
  /** Number of packages on the line. */
  count: number;
  /** True when the receipt gives the weight, which differs from purchase to purchase. */
  weighed: boolean;
  /** True when an earlier confirmation filled in this row. */
  remembered?: boolean;
}

export interface RememberedName {
  printed: string;
  name: string;
  perCount: number | null;
  unit: ReceiptItem["unit"] | null;
  location: ReceiptItem["location"];
}

/** Applies what was confirmed before. A weight printed on this receipt always wins. */
export function applyRemembered(items: ReceiptItem[], known: RememberedName[]): ReceiptItem[] {
  const byName = new Map(known.map((entry) => [entry.printed, entry]));
  return items.map((item) => {
    const entry = byName.get(item.printed);
    if (!entry) return item;
    const amount =
      !item.weighed && entry.perCount !== null && entry.unit !== null
        ? { quantity: Math.round(entry.perCount * item.count * 1000) / 1000, unit: entry.unit }
        : {};
    return { ...item, ...amount, name: entry.name, location: entry.location, remembered: true };
  });
}

export interface Receipt {
  store: "ica" | "willys";
  date: string | null;
  items: ReceiptItem[];
  /** True when every line, including discounts and deposits, adds up to the total. */
  matchesTotal: boolean;
}

/** "1 083,33" or "-9,80" as a number of öre. */
const ore = (text: string) => Math.round(Number(text.replace(/\s/g, "").replace(",", ".")) * 100);

const AMOUNT = /(-?\d+,\d{2})$/;
const ICA_ITEM = /^\*?(.+?) \d{7} \d+,\d{2} (\d+,\d{2}) (st|kg) -?\d+,\d{2}$/;
const WILLYS_ITEM = /^(.+?)(?: (\d+)st\*\d+,\d{2}| (\d+,\d+)kg\*\d+,\d{2}(?:kr\/kg)?)? (\d+,\d{2})$/;
const SIZE = /(\d+(?:,\d+)?) ?(kg|g|ml|cl|dl|l)(?![a-zåäö])/i;
const TO_BASE = { kg: [1000, "g"], g: [1, "g"], l: [1000, "ml"], dl: [100, "ml"], cl: [10, "ml"], ml: [1, "ml"] } as const;

const NOT_FOOD = /kasse|påse|servett|diskmedel|tvättmedel|toalett|hushållspapper|tandkräm|schampo|batteri/i;
const FREEZER = /fryst|glass(?!ås)|pizza/i;
const PANTRY = /micropop|popcorn|chokladkaka|saftsoppa|buljong|sås|spice|chips|doodles|burk godis|pasta cup|ramen|nudl/i;
const FRIDGE =
  /mjölk|grädde|yoghurt|fil(?![a-zåäö])|ost(?![a-zåäö])|mozzarella|parmigiano|västerbotten|skinka|salami|salame|korv|bacon|färs|kyckling|kalkon|serrano|pastej|ägg|smör|räkor|sill|sallad|gurka|paprika|champinjon|lasagne|tzatziki|dip|mayo|skagen/i;

function locationOf(name: string): ReceiptItem["location"] {
  if (FREEZER.test(name)) return "freezer";
  if (PANTRY.test(name)) return "pantry";
  return FRIDGE.test(name) ? "fridge" : "pantry";
}

/** Willys prints names in capitals. */
const readable = (name: string) =>
  name === name.toLocaleUpperCase("sv") ? name.charAt(0) + name.slice(1).toLocaleLowerCase("sv") : name;

function item(printed: string, count: number, kilos: number | null): ReceiptItem {
  const name = readable(printed.trim());
  const size = SIZE.exec(name);
  let quantity = count;
  let unit: ReceiptItem["unit"] = "st";
  if (kilos !== null) {
    quantity = Math.round(kilos * 1000);
    unit = "g";
  } else if (size) {
    const [factor, base] = TO_BASE[size[2]!.toLowerCase() as keyof typeof TO_BASE];
    quantity = Math.round(count * Number(size[1]!.replace(",", ".")) * factor);
    unit = base;
  }
  return {
    name,
    quantity,
    unit,
    location: locationOf(name),
    food: !NOT_FOOD.test(name),
    printed: printed.trim(),
    count: kilos === null ? count : 1,
    weighed: kilos !== null,
  };
}

/** The lines between the start of the goods and the total. */
function section(lines: string[], start: RegExp, end: RegExp) {
  const from = lines.findIndex((line) => start.test(line));
  if (from < 0) return [];
  const length = lines.slice(from + 1).findIndex((line) => end.test(line));
  return length < 0 ? [] : lines.slice(from + 1, from + 1 + length);
}

export function parseReceipt(text: string): Receipt | null {
  const lines = text.split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const store = lines.some((l) => /^ICA /.test(l)) ? "ica" : lines.some((l) => /Willys|Självscanning/i.test(l)) ? "willys" : null;
  if (!store) return null;

  const goods =
    store === "ica"
      ? section(lines, /^Beskrivning Artikelnummer/, /^Betalat /)
      : section(lines, /Start Självscanning/i, /Slut Självscanning/i);
  const totalLine = lines.map((l) => (store === "ica" ? /^Betalat (.+)$/ : /^Totalt (.+) SEK$/).exec(l)).find(Boolean);

  const items: ReceiptItem[] = [];
  let sum = 0;
  for (const line of goods) {
    const amount = AMOUNT.exec(line);
    if (amount) sum += ore(amount[1]!);
    if (store === "ica") {
      const hit = ICA_ITEM.exec(line);
      if (!hit) continue;
      const value = Number(hit[2]!.replace(",", "."));
      items.push(hit[3] === "kg" ? item(hit[1]!, 1, value) : item(hit[1]!, value, null));
    } else {
      // Deposits and discounts are not goods.
      if (/^(\+|Rabatt:|\d+ \*)/i.test(line)) continue;
      const hit = WILLYS_ITEM.exec(line);
      if (hit) items.push(item(hit[1]!, Number(hit[2] ?? 1), hit[3] ? Number(hit[3].replace(",", ".")) : null));
    }
  }

  const date = /(?:^| )(20\d{2}-\d{2}-\d{2})(?: |$)/.exec(lines.join(" "))?.[1] ?? null;
  return { store, date, items, matchesTotal: totalLine !== undefined && totalLine !== null && ore(totalLine[1]!) === sum };
}
