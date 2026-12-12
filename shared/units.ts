// Unit order is part of the simulator's saved profile format.
export const UNIT_NAMES = ["spear","sword","axe","archer","spy","light","marcher","heavy","ram","catapult","knight","snob"] as const;
export type UnitName = typeof UNIT_NAMES[number];
export const BUILDING_NAMES = {"storage":"Warehouse","farm":"Farm"} as const;
