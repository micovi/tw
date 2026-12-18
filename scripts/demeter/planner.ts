export interface Options {
  group: number;
  distance: number;
  interval: number;
  losses: boolean;
  template: "auto" | "a" | "b";
  newBarbs: boolean;
}
export const defaults: Options = { group: 0, distance: 25, interval: 10, losses: false, template: "auto", newBarbs: false };

export function settings(raw: string | null): Options {
  let saved: Partial<Options>;
  try { saved = JSON.parse(raw || "{}") ?? {}; } catch { return { ...defaults }; }
  const bounded = (n: unknown, min: number, max: number, fallback: number) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
  return {
    group: bounded(saved.group, 0, Number.MAX_SAFE_INTEGER, 0),
    distance: bounded(saved.distance, 1, 1500, defaults.distance),
    interval: bounded(saved.interval, 1, 1440, defaults.interval),
    losses: saved.losses === true, newBarbs: saved.newBarbs === true,
    template: saved.template === "a" || saved.template === "b" ? saved.template : "auto",
  };
}

export type Counts = Record<string, number>;
export interface Village { id: number; coord: string; name: string; units: Counts }
export interface Target { id: number; coord: string; full: boolean; report: string }
export interface Template { id: number; units: Counts; speed: number }
export interface FarmData {
  sources: Village[];
  targets: Target[];
  templates: Partial<Record<"a" | "b", Template>>;
  arrivals: Map<string, number[]>;
  now: number;
}
export interface Order {
  source: Village; target: Target; slot: "a" | "b"; template: Template;
  distance: number; travel: number; arrival: number;
}
export const gapMs = 250;

function distance(a: string, b: string) {
  const [x, y] = a.split("|").map(Number);
  const [u, v] = b.split("|").map(Number);
  return Math.hypot(x - u, y - v);
}

export function eligible(report: string, options: Options) {
  return report === "green" || report === "blue" || (report === "yellow" && options.losses)
    || (report === "new" && options.newBarbs);
}

export function fits(arrivals: number[], target: Target, eta: number, interval: number) {
  return !arrivals.length || (target.report !== "new" && arrivals.every(time => Math.abs(time - eta) >= interval * 60));
}

export function plan(data: FarmData, options: Options): Order[] {
  const reserved = new Map([...data.arrivals].map(([key, times]) => [key, [...times]]));
  const result: Order[] = [];
  const farms = data.targets.filter(t => eligible(t.report, options));
  for (const source of data.sources) {
    const units = { ...source.units };
    const nearby = farms.map(target => ({ target, fields: distance(source.coord, target.coord) }))
      .filter(farm => farm.fields > 0 && farm.fields < options.distance)
      .sort((a, b) => a.fields - b.fields);
    for (const { target, fields } of nearby) {
      const slot = options.template === "auto" ? target.full ? "b" : "a" : options.template;
      const template = data.templates[slot];
      if (!template) throw Error("Set up template " + slot.toUpperCase() + " in Loot Assistant.");
      const required = Object.entries(template.units);
      if (!required.length || !required.every(([id, n]) => n > 0 && units[id] >= n)) continue;
      const travel = Math.round(fields * template.speed * 60);
      const arrival = data.now + travel + Math.round(result.length * gapMs / 1000);
      const times = reserved.get(target.coord) ?? [];
      if (!fits(times, target, arrival, options.interval)) continue;
      for (const [id, n] of required) units[id] -= n;
      times.push(arrival);
      reserved.set(target.coord, times);
      result.push({ source, target, slot, template, distance: fields, travel, arrival });
    }
  }
  return result;
}
