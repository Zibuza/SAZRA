import type { IngredientAlias } from "./types";

const GEO: Record<string, string> = {
  ა: "a",  ბ: "b",  გ: "g",  დ: "d",  ე: "e",
  ვ: "v",  ზ: "z",  თ: "t",  ი: "i",  კ: "k",
  ლ: "l",  მ: "m",  ნ: "n",  ო: "o",  პ: "p",
  ჟ: "zh", რ: "r",  ს: "s",  ტ: "t",  უ: "u",
  ფ: "p",  ქ: "k",  ღ: "gh", ყ: "k",  შ: "sh",
  ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch",
  ხ: "kh", ჯ: "j",  ჰ: "h",
};

export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, "");
}

export function georgianToLatin(text: string): string {
  return [...text].map((ch) => GEO[ch] ?? ch).join("");
}

export function searchIngredients(
  query: string,
  aliases: IngredientAlias[]
): string[] {
  const normQ = normalize(query);
  if (!normQ) return [];
  const latinQ = normalize(georgianToLatin(normQ));

  const exact = new Set<string>();
  const prefix = new Set<string>();
  const contains = new Set<string>();

  for (const a of aliases) {
    const normA = a.normalized;
    const latinA = normalize(georgianToLatin(a.alias));

    let best = 0;
    for (const q of [normQ, latinQ]) {
      for (const f of [normA, latinA]) {
        if (q === f) best = Math.max(best, 3);
        else if (f.startsWith(q)) best = Math.max(best, 2);
        else if (f.includes(q)) best = Math.max(best, 1);
      }
    }

    if (best === 3) exact.add(a.ingredient_id);
    else if (best === 2) prefix.add(a.ingredient_id);
    else if (best === 1) contains.add(a.ingredient_id);
  }

  const result: string[] = [];
  for (const id of exact) result.push(id);
  for (const id of prefix) if (!exact.has(id)) result.push(id);
  for (const id of contains) if (!exact.has(id) && !prefix.has(id)) result.push(id);
  return result;
}
