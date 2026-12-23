import type { Villager } from "./register.ts";

// Währung (concept „Währung: Niemand hilft umsonst“). One number in the purse (Schilling) and three
// means of payment without a number: gifts, favours, gossip. Money buys words, not truth: paying
// changes the attitude (answers instead of refusals), never the facts. Paying is public.

export type Gift = { readonly id: string; readonly name: string; readonly price: number; readonly keywords: RegExp };

/** What the market sells in the morning (Mehl only as a gift, never as a currency). */
export const GIFTS: readonly Gift[] = [
  { id: "gin", name: "eine Flasche Wacholdergin", price: 3, keywords: /gin|schnaps|wacholder|flasche/i },
  { id: "tabak", name: "ein Päckchen Tabak", price: 2, keywords: /tabak|pfeife|kraut/i },
  { id: "kerzen", name: "Kerzen für die Toten", price: 2, keywords: /kerze|licht|wachs/i },
  { id: "mehl", name: "ein Pfund Mehl", price: 1, keywords: /mehl|brot/i },
  { id: "torf", name: "ein Korb Torf", price: 1, keywords: /torf|feuer|wärme/i },
  { id: "laudanum", name: "ein Fläschchen Laudanum", price: 5, keywords: /laudanum|schlaf|mohn|tropfen/i },
  { id: "band", name: "ein rotes Band", price: 1, keywords: /band|schleife|kater|katze|hund/i },
];

/** What a thing in the bag is called; moor water is drawn, not bought (moor.ts). */
export const bagName = (id: string): string => (id === "moorwasser" ? "eine Flasche Moorwasser" : (GIFTS.find((g) => g.id === id)?.name ?? id));

export const START_PURSE = 20;
/** What the district judge sends for an accusation that ends in a verdict. */
export const FEE = 15;

export type Price = { readonly takes: readonly string[]; readonly insultedBy: readonly string[]; readonly favourite: string; readonly favourAsk: string };
export type Wealth = "poor" | "modest" | "rich";

/** The person's price; derived from faction, trade and temperament where the register has none yet. */
export function priceOf(v: Villager): Price {
  if (v.price !== undefined) return v.price;
  const takes = new Set<string>();
  const insultedBy = new Set<string>();
  if (v.faction === "faction:kirchspiel") (takes.add("gift"), takes.add("favour"));
  if (v.faction === "faction:muehle") (takes.add("coin"), takes.add("gossip"));
  if (v.faction === "faction:moorleute") (takes.add("gift"), takes.add("favour"));
  if (v.faction === "faction:bahnleute") (takes.add("coin"), takes.add("gift"));
  if (v.temperament === "sly") (takes.add("coin"), takes.add("gossip"));
  if (/Pfarrer/.test(v.trade)) (insultedBy.add("coin"), takes.delete("coin"), takes.add("gossip"));
  if (takes.size === 0) takes.add("gift");
  const favourite = v.faction === "faction:kirchspiel" ? "Kerzen für die Toten" : v.faction === "faction:moorleute" ? "ein Pfund Mehl" : v.faction === "faction:muehle" ? "eine Flasche Wacholdergin" : "ein Päckchen Tabak";
  return { takes: [...takes], insultedBy: [...insultedBy], favourite, favourAsk: "Bring mir etwas aus der Wachstube zurück, das mir gehört." };
}

export function wealthOf(v: Villager): Wealth {
  if (v.wealth !== undefined) return v.wealth;
  if (v.age < 16 || v.faction === "faction:moorleute") return "poor";
  if (/Müller|Wirt|Pfarrer/.test(v.trade)) return "rich";
  return "modest";
}

/** What a piece of information costs: by the severity of the touched secret (1..10 Schilling). */
export function infoPrice(v: Villager): number {
  const worst = Math.max(0, ...v.secrets.filter((s) => !s.exposed).map((s) => s.severity));
  return Math.min(10, 1 + worst * 2);
}

/** How a gift lands: favourite doubles, a wanted gift helps, anything else insults. */
export function giftEffect(v: Villager, gift: Gift): { patience: number; text: string } {
  const p = priceOf(v);
  if (gift.keywords.test(p.favourite)) return { patience: 4, text: `${v.name} nimmt ${gift.name} und wird für einen Moment ein anderer Mensch.` };
  if (p.takes.includes("gift")) return { patience: 2, text: `${v.name} nimmt ${gift.name}, ohne Danke zu sagen.` };
  return { patience: -2, text: `${v.name} sieht ${gift.name} an wie eine Beleidigung.` };
}

/** What a culprit pays for evidence against him, by wealth. */
export const EVIDENCE_PRICE: Readonly<Record<Wealth, number>> = { poor: 4, modest: 10, rich: 25 };

/** Chance that a payment is seen, by phase: the tavern in the evening sees everything. */
export const SEEN: Readonly<Record<"morning" | "day" | "evening" | "night", number>> = { morning: 0.3, day: 0.3, evening: 0.6, night: 0.1 };
