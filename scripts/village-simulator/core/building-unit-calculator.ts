import { t } from "./calculator-language";
import { UNIT_NAMES, type UnitName } from "../../../shared/game";
import { BUILDING_NAMES } from "../../../shared/game";
import { RESOURCE_KEYS, emptyResources, type Resources } from "../../../shared/game";

// Keep this order stable. The simulator's exported profiles use positional fields.
export const BUILDINGS = {
  main: "Sediu", barracks: "Cazarmă", stable: "Grajd", garage: "Atelier",
  church: "Biserică", church_f: "Prima biserică", watchtower: "Turn de veghe",
  snob: "Academie", smith: "Fierărie", place: "Piața centrală", statue: "Statuie",
  market: "Târg", wood: "Tăietori de lemne", stone: "Mină de argilă", iron: "Mină de fier",
  farm: BUILDING_NAMES.farm, storage: BUILDING_NAMES.storage, hide: "Ascunzătoare", wall: "Zid",
} as const;
export type Building = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as Building[];
const BASE_POINTS: Record<Building, number> = {
  main: 10, barracks: 16, stable: 20, garage: 24, church: 10, church_f: 10, watchtower: 42,
  snob: 512, smith: 19, place: 0, statue: 24, market: 10, wood: 6, stone: 6, iron: 6,
  farm: 5, storage: 6, hide: 5, wall: 8,
};
export const UNIT_IDS = [...UNIT_NAMES, "militia"] as const;
export type Unit = UnitName | "militia";
export const UNITS = {
  spear: "Lăncier", sword: "Spadasin", axe: "Luptător cu topor", archer: "Arcaș",
  spy: "Spion", light: "Cavalerie ușoară", marcher: "Arcaș călare", heavy: "Cavalerie grea",
  ram: "Berbec", catapult: "Catapultă", knight: "Paladin", snob: "Nobil", militia: "Miliție",
} as const satisfies Record<Unit, string>;
export const BONUS_GROUPS = {
  "Producție": { wood: "Lemn", stone: "Argilă", iron: "Fier" },
  "Fermă": { farmVillage: "Sat", farmFlag: "Steag", farmItem: "Inventar" },
  "Pradă": { haulFlag: "Steag", haulItem: "Inventar" },
  "Recrutare": { barracks: "Cazarmă", stable: "Grajd", garage: "Atelier", snob: "Academie" },
  "Negustori": { marketVillage: "Sat", marketItem: "Inventar" },
  "Magazie": { storageVillage: "Sat", storageItem: "Inventar" },
} as const;
type Group = typeof BONUS_GROUPS;
export type Bonus = { [K in keyof Group]: keyof Group[K] }[keyof Group];
export const BONUS_IDS = Object.values(BONUS_GROUPS).flatMap(group => Object.keys(group)) as Bonus[];
export const maxBonus = (id: Bonus) => id === "haulFlag" ? 300 : 500;
export const MAX_UNITS = 32_000;

export type Levels = Partial<Record<Building, number>>;
export interface Simulation {
  levels: Levels;
  units: Partial<Record<Unit, number>>;
  bonuses: Partial<Record<Bonus, number>>;
}
export interface CalculatorWorld {
  speed: number;
  buildings: {
    id: Building; min: number; max: number; base: Resources; factors: Resources;
    pop: number; popFactor: number; pointFactor: number;
  }[];
  units: { id: Unit; pop: number; carry: number; seconds: number; cost: Resources | null }[];
}

const BUILD_REQUIRES: Partial<Record<Building, Levels>> = {
  barracks: { main: 3 }, stable: { main: 10, barracks: 5, smith: 5 }, garage: { main: 10, smith: 10 },
  church: { main: 5, farm: 5 }, watchtower: { main: 5, farm: 5 },
  snob: { main: 20, smith: 20, market: 10 }, smith: { main: 5, barracks: 1 },
  market: { main: 3, storage: 2 }, wall: { barracks: 1 },
};
const TRAIN_AT = {
  spear: "barracks", sword: "barracks", axe: "barracks", archer: "barracks",
  spy: "stable", light: "stable", marcher: "stable", heavy: "stable",
  ram: "garage", catapult: "garage", knight: "statue", snob: "snob", militia: null,
} as const;
const TRAIN_REQUIRES: Partial<Record<Unit, Levels>> = {
  axe: { smith: 2 }, archer: { barracks: 5, smith: 5 }, light: { stable: 3 }, marcher: { stable: 5 },
  heavy: { stable: 10, smith: 15 }, catapult: { garage: 2, smith: 12 }, snob: BUILD_REQUIRES.snob,
};

function missing(levels: Levels, requirements: Levels = {}) {
  return BUILDING_IDS.filter(id => (levels[id] ?? 0) < (requirements[id] ?? 0))
    .map(id => `${t(BUILDINGS[id])} ${requirements[id]}`).join(", ");
}

export function buildingLevels(world: CalculatorWorld, source: "min" | "max" | Record<string, unknown>): Levels {
  return Object.fromEntries(world.buildings.map(b => {
    const n = typeof source === "string" ? b[source] : Number(source[b.id]);
    return [b.id, Number.isInteger(n) ? Math.min(b.max, Math.max(b.min, n)) : b.min];
  }));
}

const atLevel = (base: number, factor: number, level: number) => level ? base * factor ** (level - 1) : 0;

/** Rebuild the totals from the inputs, keeping formatted values out of the arithmetic. */
export function simulateVillage(world: CalculatorWorld, plan: Simulation) {
  const levels = buildingLevels(world, plan.levels);
  const level = (id: Building) => levels[id] ?? 0;
  const bonus = (key: Bonus) => (plan.bonuses[key] ?? 0) / 100;
  const scale = (key: Bonus) => 1 + bonus(key);
  const lastCost = emptyResources(), buildingCost = emptyResources(), unitCost = emptyResources();
  let buildingPop = 0, points = 0;
  const buildings = world.buildings.map(b => {
    const n = level(b.id);
    const cost = emptyResources();
    for (const key of RESOURCE_KEYS) {
      cost[key] = Math.round(atLevel(b.base[key], b.factors[key], n));
      lastCost[key] += cost[key];
      for (let i = 1; i <= n; i++) buildingCost[key] += atLevel(b.base[key], b.factors[key], i);
    }
    const pop = Math.round(atLevel(b.pop, b.popFactor, n));
    const score = Math.round(atLevel(BASE_POINTS[b.id], b.pointFactor, n));
    buildingPop += pop;
    points += score;
    return { ...b, level: n, pop, score, cost, requires: missing(levels, BUILD_REQUIRES[b.id]) };
  });

  const queues: Partial<Record<Building, number>> = {};
  let unitPop = 0, haul = 0;
  const unknownCosts: Unit[] = [];
  const units = world.units.map(u => {
    const at = TRAIN_AT[u.id];
    const requires = missing(levels, { ...(at && { [at]: 1 }), ...TRAIN_REQUIRES[u.id] });
    const count = plan.units[u.id] ?? 0;
    const active = requires ? 0 : count;
    if (active && !u.cost) unknownCosts.push(u.id);
    if (u.cost) for (const key of RESOURCE_KEYS) unitCost[key] += u.cost[key] * active;
    const pop = u.pop * active;
    const carry = Math.round(u.carry * active * scale("haulFlag") * scale("haulItem"));
    // get_unit_info already provides the world's training time. Queues run in parallel.
    const seconds = !at ? 0 : at === "statue" ? u.seconds * active
      : Math.ceil(2 / 3 * u.seconds * 1.06 ** -level(at) * active / scale(at));
    if (at) queues[at] = (queues[at] ?? 0) + seconds;
    unitPop += pop;
    haul += carry;
    return { id: u.id, count, pop, carry, seconds, requires };
  });

  const production = emptyResources(), totalCost = emptyResources();
  for (const key of RESOURCE_KEYS) {
    buildingCost[key] = Math.round(buildingCost[key]);
    totalCost[key] = buildingCost[key] + unitCost[key];
    production[key] = Math.round(atLevel(30, 1.163118, level(key)) * world.speed * scale(key));
  }
  const capacity = Math.floor(atLevel(240, 1.172103, level("farm")) * scale("farmVillage") * scale("farmFlag") * scale("farmItem"));
  const market = level("market"), hide = level("hide");
  const hidden = atLevel(150, 4 / 3, hide);
  return {
    buildings, units, points, lastCost, buildingCost, unitCost: unknownCosts.length ? null : unitCost,
    totalCost: unknownCosts.length ? null : totalCost, unknownCosts, queues, haul, production,
    buildingPop, unitPop, capacity, free: capacity - buildingPop - unitPop,
    storage: Math.round(atLevel(1000, 1.2294934, level("storage")) * (1 + bonus("storageVillage") + bonus("storageItem"))),
    merchants: Math.round((market < 10 ? market : 10 + (market - 10) ** 2) * (1 + bonus("marketVillage") + bonus("marketItem"))),
    hidden: hide > 7 ? Math.ceil(hidden / 5) * 5 : Math.round(hidden),
    wall: Math.round((1.037 ** level("wall") - 1) * 100),
  };
}
export type VillageEstimate = ReturnType<typeof simulateVillage>;
