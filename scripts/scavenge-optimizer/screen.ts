import type { ScavengeSlot, Troop } from "./optimizer";

export const types = {
  spear: ["Spear fighter", 25, 1], sword: ["Swordsman", 15, 1], axe: ["Axeman", 10, 1],
  archer: ["Archer", 10, 1], light: ["Light cavalry", 80, 4], marcher: ["Mounted archer", 50, 5],
  heavy: ["Heavy cavalry", 50, 6], knight: ["Paladin", 100, 10],
} as const;
export type Unit = keyof typeof types;
export type Squad = ScavengeSlot & { status: "Away" | "Locked" | "Unlocking" | "" };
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
  const slots = Object.values(screen.village.options).map((option): Squad => ({
    id: Number(option.base.id), lootFactor: Number(option.base.loot_factor),
    status: option.isUnlocking() ? "Unlocking" : option.isLocked() ? "Locked" : option.hasActiveSquad() ? "Away" : "",
    duration: capacity => option.calcDurationSeconds(capacity),
  })).sort((a,b) => a.id - b.id);
  if (!army.length || !slots.length || slots.some(s => ![1,2,3,4].includes(s.id) || !(s.lootFactor > 0))) return null;
  return { army, slots, minimum: positive(screen.candidate_squad?.min_pop_to_send, 10),
    demo: document.documentElement.dataset.demo === "scavenge-optimizer" };
}
