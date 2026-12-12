export { BUILDING_NAMES, UNIT_NAMES, type UnitName } from "./units";

export const RESOURCE_KEYS = ["wood", "stone", "iron"] as const;
export type Resources = Record<typeof RESOURCE_KEYS[number], number>;
export const emptyResources = (): Resources => ({ wood: 0, stone: 0, iron: 0 });

export function tagText(parent: Element, tag: string) {
  return parent.getElementsByTagName(tag)[0]?.textContent?.trim() ?? null;
}
