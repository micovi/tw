import { t } from "./calculator-language";
import { BUILDING_IDS, UNIT_IDS, type CalculatorWorld, type Unit } from "./building-unit-calculator";
import { RESOURCE_KEYS, type Resources } from "../../../shared/game";
import { tagText } from "../../../shared/game";

type Prices = Partial<Record<Unit, Resources>>;
interface CalculatorData {
  config: string;
  buildings: string;
  units: string;
  prices: Prices;
}

function readConfig(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const config = doc.querySelector("config");
  if (!config || doc.querySelector("parsererror")) throw Error(t("Configurația lumii nu este disponibilă."));
  return config;
}

function field(node: Element, key: string, fallback?: number) {
  const raw = tagText(node, key);
  const value = raw ? Number(raw) : fallback;
  if (value === undefined || !Number.isFinite(value) || value < 0) {
    throw Error(`${t("Valoare lipsă sau invalidă pentru")} ${node.localName} / ${key}.`);
  }
  return value;
}

function price(value: unknown): Resources | null {
  if (!value || typeof value !== "object") return null;
  const cost = value as Record<string, unknown>;
  if (!RESOURCE_KEYS.every(key => /^\d+$/.test(String(cost[key])) && Number.isSafeInteger(Number(cost[key])))) return null;
  return { wood: Number(cost.wood), stone: Number(cost.stone), iron: Number(cost.iron) };
}

// Cache only the numeric costs. The native AJAX response may contain account data.
export function unitPrices(data: { unit_data?: Partial<Record<Unit, unknown>> }): Prices {
  const prices: Prices = {};
  for (const id of UNIT_IDS) {
    const cost = price(data?.unit_data?.[id]);
    if (cost) prices[id] = cost;
  }
  return prices;
}

export function parseCalculatorWorld(data: CalculatorData): CalculatorWorld {
  const speed = field(readConfig(data.config), "speed");
  if (!speed) throw Error(t("Viteza lumii este invalidă."));
  const buildings = Array.from(readConfig(data.buildings).children);
  const units = Array.from(readConfig(data.units).children);
  const world: CalculatorWorld = { speed, buildings: [], units: [] };
  for (const id of BUILDING_IDS) {
    // wood, stone and iron are also nested cost fields in every building.
    const node = buildings.find(el => el.localName === id);
    if (!node) continue;
    const min = field(node, "min_level", 0), max = field(node, "max_level");
    if (!Number.isInteger(max) || max > 100 || !Number.isInteger(min) || min > max) {
      throw Error(`${t("Nivel invalid pentru")} ${id}.`);
    }
    if (!max) continue;
    world.buildings.push({
      id, min, max,
      base: { wood: field(node, "wood"), stone: field(node, "stone"), iron: field(node, "iron") },
      factors: { wood: field(node, "wood_factor", 1), stone: field(node, "stone_factor", 1), iron: field(node, "iron_factor", 1) },
      pop: field(node, "pop"), popFactor: field(node, "pop_factor", 1), pointFactor: field(node, "build_time_factor", 1.2),
    });
  }
  for (const id of UNIT_IDS) {
    const node = units.find(el => el.localName === id);
    if (!node || (id === "knight" && !world.buildings.some(b => b.id === "statue"))) continue;
    world.units.push({
      id, seconds: field(node, "build_time"), pop: field(node, "pop"), carry: field(node, "carry"),
      cost: price(data.prices[id]),
    });
  }
  if (!world.buildings.some(b => b.id === "main") || !world.units.length) {
    throw Error(t("Nu am putut citi clădirile și unitățile lumii."));
  }
  return world;
}

/** Called only when the user opens the calculator. Each world has its own origin. */
export async function loadCalculatorWorld(getPrices: () => Promise<Prices>): Promise<CalculatorWorld> {
  const key = "twr.calculator.world.v1";
  try {
    const cached = JSON.parse(localStorage.getItem(key) ?? "null");
    const age = Date.now() - cached?.at;
    if (age >= 0 && age < 3_600_000) return parseCalculatorWorld(cached.data);
  } catch { /* Missing or outdated cache. */ }

  async function xml(func: string) {
    const response = await fetch("/interface.php?func=" + func, {
      credentials: "same-origin", redirect: "error", signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw Error(`${t("Jocul nu a trimis configurația")} (${response.status}).`);
    return response.text();
  }
  const [config, buildings, units] = await Promise.all([xml("get_config"), xml("get_building_info"), xml("get_unit_info")]);
  const data = { config, buildings, units, prices: {} as Prices };
  const world = parseCalculatorWorld(data);
  data.prices = await getPrices().catch(() => ({}));
  for (const unit of world.units) unit.cost = data.prices[unit.id] ?? null;
  if (data.prices.spear) {
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch { /* Optional cache. */ }
  }
  return world;
}
