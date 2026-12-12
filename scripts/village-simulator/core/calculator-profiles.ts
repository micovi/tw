import { t } from "./calculator-language";
import {
  BUILDING_IDS, UNIT_IDS, BONUS_IDS, maxBonus, MAX_UNITS, buildingLevels,
  type CalculatorWorld, type Simulation,
} from "./building-unit-calculator";

export const MAX_PROFILE_NAME = 80;

export function profileName(input: string) {
  const name = input.trim();
  if (!name || name.length > MAX_PROFILE_NAME || /[,\r\n]/.test(name)) throw Error(t("Alege un nume de maximum 80 de caractere, fără virgulă."));
  return name;
}

export function copyName(source: string, profiles: SavedProfile[]) {
  const taken = new Set(profiles.map(p => p.name));
  const base = source.replace(/ \((?:copie|copy)(?: \d+)?\)$/, "");
  for (let i = 1; ; i++) {
    const suffix = " (" + t("copie") + (i === 1 ? "" : " " + i) + ")";
    const name = base.slice(0, MAX_PROFILE_NAME - suffix.length).replace(/[\uD800-\uDBFF]$/, "").trimEnd() + suffix;
    if (!taken.has(name)) return name;
  }
}

/** v1.5 uses two radio buttons after the buildings, and stops before the last two storage bonuses. */
export function exportProfile(name: string, plan: Simulation) {
  const inputs = [
    ...BUILDING_IDS.map(id => plan.levels[id] ?? 0), "on", "on",
    ...UNIT_IDS.map(id => plan.units[id] ?? 0),
    ...BONUS_IDS.map(id => plan.bonuses[id] ?? 0),
  ].map(String);
  return profileName(name) + "," + btoa(JSON.stringify({ inputs }));
}

export function importProfile(text: string, world: CalculatorWorld): { name: string; plan: Simulation } {
  const code = text.trim();
  const comma = code.lastIndexOf(",");
  const invalid = Error(t("Cod de profil invalid. Verifică dacă l-ai copiat integral."));
  if (comma < 1 || code.length > 4096) throw invalid;
  const name = profileName(code.slice(0, comma));
  let values: unknown;
  try { values = JSON.parse(atob(code.slice(comma + 1))).inputs; } catch { throw invalid; }
  if (!Array.isArray(values) || ![48, 50].includes(values.length)) throw invalid;
  const inputs = values;
  function read(index: number, max: number) {
    const raw = inputs[index];
    if (raw === "" || index >= inputs.length) return 0;
    if ((typeof raw !== "string" && typeof raw !== "number") || !/^\d+$/.test(String(raw)) || Number(raw) > max) throw invalid;
    return Number(raw);
  }
  const raw = Object.fromEntries(BUILDING_IDS.map((id, i) => [id, read(i, 100)]));
  const levels = buildingLevels(world, raw);
  const units: Simulation["units"] = {};
  const bonuses: Simulation["bonuses"] = {};
  const offset = BUILDING_IDS.length + 2;
  for (const [i, id] of UNIT_IDS.entries()) {
    const n = read(offset + i, MAX_UNITS);
    if (world.units.some(u => u.id === id)) units[id] = n;
  }
  for (const [i, id] of BONUS_IDS.entries()) bonuses[id] = read(offset + UNIT_IDS.length + i, maxBonus(id));
  return { name, plan: { levels, units, bonuses } };
}

export type SavedProfile = { name: string; plan: Simulation; code: string };

// The existing list is ordered by save time, including replacements.
export function readProfiles(key: string, world: CalculatorWorld): SavedProfile[] {
  const profiles: SavedProfile[] = [];
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(list)) return profiles;
    for (const code of list) {
      if (typeof code !== "string") continue;
      try { profiles.push({ ...importProfile(code, world), code }); }
      catch { /* Skip a damaged entry without losing the previous valid profile. */ }
    }
  } catch { /* Storage is optional for simulations. */ }
  return profiles;
}
