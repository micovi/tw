import type { ScavengeAllocation, ScavengeSlot, Troop } from "./optimizer";

export const types = {
  spear: ["Spear fighter", 25, 1], sword: ["Swordsman", 15, 1], axe: ["Axeman", 10, 1],
  archer: ["Archer", 10, 1], light: ["Light cavalry", 80, 4], marcher: ["Mounted archer", 50, 5],
  heavy: ["Heavy cavalry", 50, 6], knight: ["Paladin", 100, 10],
} as const;
export type Unit = keyof typeof types;
export type Squad = ScavengeSlot & { card: HTMLElement; status: "Away" | "Locked" | "Unlocking" | "" };
export type Army = (Troop & { id: Unit })[];
export type Snapshot = { army: Army; slots: Squad[]; minimum: number; demo: boolean };

type Option = {
  base: { id: number; loot_factor: number };
  isLocked(): boolean;
  isUnlocking(): boolean;
  hasActiveSquad(): boolean;
  calcDurationSeconds(capacity: number): number;
};

declare const ScavengeScreen: {
  village: { options: Record<number, Option>; unit_carry_factor?: number };
  candidate_squad?: { min_pop_to_send?: number };
  sendable_units?: Partial<Record<Unit, { carry: number; pop: number }>>;
};

const positive = (value: unknown, fallback: number) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;

export function readScreen(): Snapshot | null {
  const widget = document.querySelector("table.candidate-squad-widget");
  if (!widget || typeof ScavengeScreen === "undefined" || !ScavengeScreen?.village?.options) return null;
  const screen = ScavengeScreen;
  const multiplier = positive(screen.village.unit_carry_factor, 1);
  const links = widget.querySelectorAll("a.units-entry-all");
  const inputs = widget.querySelectorAll<HTMLInputElement>("input.unitsInput");
  const army: Army = [];
  inputs.forEach((input, index) => {
    const id = input.name as Unit;
    if (!Object.hasOwn(types, id)) return;
    const link = input.closest("td")?.querySelector("a.units-entry-all") ?? (inputs.length === links.length ? links[index] : null);
    const digits = link?.textContent?.replace(/\D/g, "");
    if (!digits || army.some(t => t.id === id)) return;
    const native = screen.sendable_units?.[id];
    const [, carry, pop] = types[id];
    army.push({ id, count: Number(digits), carry: positive(native?.carry, carry) * multiplier, pop: positive(native?.pop, pop) });
  });
  const cards = [...document.querySelectorAll<HTMLElement>(".scavenge-option")];
  const options = Object.values(screen.village.options).sort((a,b) => a.base.id - b.base.id);
  if (cards.length !== options.length) return null;
  const explicitIds = cards.map(card => Number(card.dataset.optionId ?? card.dataset.id));
  const identified = explicitIds.some(id => Number.isInteger(id) && id > 0);
  const slots = options.map((option, i): Squad => ({
    card: cards[identified ? explicitIds.indexOf(Number(option.base.id)) : i],
    id: Number(option.base.id), lootFactor: Number(option.base.loot_factor),
    status: option.isUnlocking() ? "Unlocking" : option.isLocked() ? "Locked" : option.hasActiveSquad() ? "Away" : "",
    duration: capacity => option.calcDurationSeconds(capacity),
  }));
  if (!army.length || !slots.length || slots.some(s => !s.card || ![1,2,3,4].includes(s.id) || !(s.lootFactor > 0))) return null;
  return { army, slots, minimum: positive(screen.candidate_squad?.min_pop_to_send, 10),
    demo: document.documentElement.dataset.demo === "scavenge-optimizer" };
}

/** Keep the optimizer outside the native row of options, including when it uses flex or a grid. */
export function placeOptimizer(host: HTMLElement) {
  const table = document.querySelector("table.candidate-squad-widget");
  if (!table) {
    (document.getElementById("content_value") ?? document.body).prepend(host);
    return;
  }
  let options = document.querySelector(".scavenge-option");
  if (options && !table.contains(options)) {
    const ancestors = new Set<Element>();
    for (let p = table.parentElement; p; p = p.parentElement) ancestors.add(p);
    while (options.parentElement && !ancestors.has(options.parentElement)) options = options.parentElement;
    if (!options.matches("td, th, tr, tbody, thead, tfoot") && !options.contains(table)) {
      if (host.nextElementSibling !== options) options.before(host);
      return;
    }
  }
  if (table.nextElementSibling !== host) table.after(host);
}

/** Replace the candidate counts only in response to a player's Fill click. */
export function fillSquad(squad: ScavengeAllocation, data: Snapshot): boolean {
  const widgets = document.querySelectorAll("table.candidate-squad-widget");
  if (widgets.length !== 1) return false;
  const inputs = [...widgets[0].querySelectorAll<HTMLInputElement>("input.unitsInput")];
  const names = new Set(inputs.map(field => field.name));
  if (names.size !== inputs.length || names.size !== data.army.length ||
      data.army.some(unit => !names.has(unit.id))) return false;

  // Check all fields before changing any of them, including excluded units.
  const entries = inputs.map(field => ({ field, count: squad.units[field.name] ?? 0 }));
  if (entries.some(({ field, count }) => !Number.isSafeInteger(count) || count < 0 ||
      ((field.matches(":disabled") || field.readOnly) && (count > 0 || Number(field.value) !== 0)))) return false;
  // A unit edit can redraw the entire row from the game's current selection.
  // Commit one field at a time and look up the next one in the updated row.
  for (const { field, count } of entries) {
    if (field.matches(":disabled") || field.readOnly) continue;
    const input = widgets[0].querySelector<HTMLInputElement>('input.unitsInput[name="' + field.name + '"]');
    if (!input || input.matches(":disabled") || input.readOnly) return false;
    const value = String(count);
    if (input.value === value || (!input.value && !count)) continue;
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: value.slice(-1) }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  return true;
}

/** Check the rendered form after the game has processed the edit, including grouped thousands. */
export function matchesSquad(squad: ScavengeAllocation, data: Snapshot): boolean {
  const widget = document.querySelector("table.candidate-squad-widget");
  if (!widget) return false;
  const capacity = widget.querySelector(".carry-max");
  if (capacity && Number(capacity.textContent?.replace(/\D/g, "")) !== squad.capacity) return false;
  return data.army.every(({ id }) => {
    const field = widget.querySelector<HTMLInputElement>('input.unitsInput[name="' + id + '"]');
    return !!field && Number(field.value) === (squad.units[id] ?? 0);
  });
}
