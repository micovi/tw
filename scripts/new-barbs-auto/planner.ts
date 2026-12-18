import type { FarmData, Order } from "../demeter/planner";

export const SEND_GAP_MS = 400;

export interface Settings {
  minDistance: number;
  maxDistance: number;
  minPoints: number;
  maxPoints: number;
  limit: number;
  slot: "a" | "b";
}
export const defaults: Settings = { minDistance: 1, maxDistance: 20, minPoints: 0, maxPoints: 9999, limit: 100, slot: "a" };
export type MapVillage = { id: number; coord: string; owner: number; points: number };
export type NewOrder = Order & { points: number };
export type Ledger = Record<string, { state: "pending" | "confirmed"; at: number }>;

export function validate(opts: Settings) {
  const values = [opts.minDistance, opts.maxDistance, opts.minPoints, opts.maxPoints, opts.limit];
  if (!values.every(n => Number.isSafeInteger(n) && n >= 0) || opts.minDistance > opts.maxDistance ||
      opts.maxDistance > 1500 || opts.minPoints > opts.maxPoints || opts.limit < 1 || opts.limit > 1000 ||
      !["a", "b"].includes(opts.slot)) throw Error("Invalid filters. Check minimum/maximum and send limit.");
}
export function parseMap(text: string): MapVillage[] {
  const seen = new Set<number>();
  const result = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).filter(Boolean).map(line => {
    const f = line.split(",");
    const raw = [f[0], f[2], f[3], f[4], f[5]];
    const [id, x, y, owner, points] = raw.map(Number);
    if (f.length !== 7 || !raw.every(n => /^\d+$/.test(n ?? "")) ||
        ![id, x, y, owner, points].every(Number.isSafeInteger) || id < 1 ||
        x > 999 || y > 999 || seen.has(id)) throw Error("Invalid world map data.");
    seen.add(id);
    return { id, coord: x + "|" + y, owner, points };
  });
  if (!result.length) throw Error("World map is empty.");
  return result;
}
function distance(a: string, b: string) {
  const [x,y] = a.split("|").map(Number), [u,v] = b.split("|").map(Number);
  return Math.hypot(x-u,y-v);
}
export function planNew(data: FarmData, map: MapVillage[], sourceId: number, playerId: number, opts: Settings, ledger: Ledger) {
  validate(opts);
  const source = data.sources.find(v => v.id === sourceId);
  const origin = map.find(v => v.id === sourceId);
  if (!source || !origin || origin.owner !== playerId || source.coord !== origin.coord) throw Error("Map or home village changed. Check the game.");
  const template = data.templates[opts.slot];
  if (!template || !Object.keys(template.units).length) throw Error("Configure template " + opts.slot.toUpperCase() + " first.");
  const required = Object.entries(template.units);
  if (!required.every(([u,n]) => Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(source.units[u]) && source.units[u] >= 0))
    throw Error("Cannot verify home troops.");
  const knownIds = new Set(data.targets.map(t => t.id));
  const knownCoords = new Set(data.targets.map(t => t.coord));
  const targets = map.filter(v => v.owner === 0 && !knownIds.has(v.id) && !knownCoords.has(v.coord) &&
    !data.arrivals.get(v.coord)?.length && !Object.hasOwn(ledger,v.id))
    .map(v => ({ ...v, distance: distance(source.coord,v.coord) }))
    .filter(v => v.distance > 0 && v.distance >= opts.minDistance && v.distance <= opts.maxDistance &&
      v.points >= opts.minPoints && v.points <= opts.maxPoints)
    .sort((a,b) => a.distance-b.distance || a.id-b.id);
  const capacity = Math.min(...required.map(([u,n]) => Math.floor(source.units[u]/n)));
  const orders: NewOrder[] = targets.slice(0, Math.min(capacity,opts.limit)).map(t => {
    const travel = Math.round(t.distance * template.speed * 60);
    return { source, target:{id:t.id, coord:t.coord, report:"new",full:false}, slot:opts.slot, template,
      distance:t.distance, points:t.points, travel, arrival:data.now+travel };
  });
  return { orders, found:targets.length, capacity };
}

// Explicit pacing for the whole queue as well as the native Loot Assistant guard.
// Stop waits for in-flight dispatch to settle; never retries an uncertain order.
export async function playOrders(
  orders: NewOrder[], signal: AbortSignal,
  io: { send: (order: NewOrder, signal: AbortSignal) => Promise<void>;
    before: (order: NewOrder) => void; confirmed: (order: NewOrder, count: number) => void;
    sleep: (ms: number, signal: AbortSignal) => Promise<void>; now: () => number }
) {
  let last = -Infinity, count = 0;
  for (const order of orders) {
    signal.throwIfAborted();
    while (io.now()-last < SEND_GAP_MS) await io.sleep(Math.max(1, Math.ceil(SEND_GAP_MS-(io.now()-last))),signal);
    signal.throwIfAborted();
    io.before(order);
    last = io.now();
    await io.send(order,signal);
    io.confirmed(order,++count);
  }
  return count;
}
