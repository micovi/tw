export type ScavengeGoal = "hourly" | "equal";
export interface Troop { id: string; count: number; pop: number; carry: number }
export interface ScavengeSlot {
  id: number;
  lootFactor: number;
  duration: (capacity: number) => number;
}
export interface ScavengeAllocation { id: number; units: Record<string, number>; capacity: number; loot: number; seconds: number }

// Both goals use the game's duration function and allocate whole units.
// Multiple seeds and integer coordinate search give a practical estimate, not a proof of a global optimum.
export function optimizeScavenge(troops: Troop[], slots: ScavengeSlot[], minimum: number,
  goal: ScavengeGoal = "hourly", roundLoot: (n: number) => number = Math.round): ScavengeAllocation[] {
  if (!slots.length) return [];
  const units = troops.filter(u => Number.isSafeInteger(u.count) && u.count > 0 && u.carry > 0);
  const totals = units.map(u => u.count);
  const population = (row: number[]) => row.reduce((sum, n, i) => sum + n * units[i].pop, 0);
  if (!units.length || population(totals) < minimum) return [];
  const capacity = (row: number[]) => Math.round(row.reduce((sum, n, i) => sum + n * units[i].carry, 0));
  const equal = goal === "equal";
  const caches = slots.map(() => new Map<number, number>());
  const utility = (row: number[], i: number) => {
    const pop = population(row);
    // Keep every selected option viable before refining the time spread.
    if (pop < minimum) return equal ? -slots.length - (minimum - pop) / minimum : 0;
    const cap = capacity(row);
    const cached = caches[i].get(cap);
    if (cached !== undefined) return cached;
    const seconds = slots[i].duration(cap);
    const value = !Number.isFinite(seconds) || seconds <= 0 ? -Infinity
      : equal ? -(((seconds - target) / maxTime) ** 2)
      : roundLoot(cap * slots[i].lootFactor) / seconds;
    caches[i].set(cap, value);
    return value;
  };
  const score = (rows: number[][]) => rows.reduce((sum, row, i) => sum + utility(row, i), 0);
  const totalCapacity = capacity(totals);
  if (!totalCapacity || slots.some(s => !Number.isFinite(s.lootFactor) || s.lootFactor <= 0 || !Number.isFinite(s.duration(totalCapacity)) || s.duration(totalCapacity) <= 0)) return [];
  const forTime = (slot: ScavengeSlot, time: number) => {
    let lo = 0, hi = totalCapacity;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (slot.duration(mid) < time) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const maxTime = Math.max(...slots.map(s => s.duration(totalCapacity))) + 1;
  let low = 0, high = maxTime;
  for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (slots.reduce((sum, s) => sum + forTime(s, mid), 0) < totalCapacity) low = mid; else high = mid; }
  // Common duration for a fractional split. Refine it using whole troops below.
  const target = (low + high) / 2;
  const balanced = slots.map(s => forTime(s, target));
  const seeds = [balanced, slots.map(() => 1), slots.map(s => 1 / Math.max(s.lootFactor, 0.001)), ...slots.map((_, i) => slots.map((_, j) => i === j ? 1 : 0))];
  let best: number[][] = []; let bestScore = -Infinity;
  for (const weights of equal ? seeds.slice(0, 2) : seeds) {
    const weight = weights.reduce((a, b) => a + b, 0);
    const rows = slots.map(() => units.map(() => 0));
    totals.forEach((total, u) => {
      let remaining = total;
      slots.forEach((_, i) => { const n = i === slots.length - 1 ? remaining : Math.floor(total * weights[i] / weight); rows[i][u] = n; remaining -= n; });
    });
    let step = Math.max(1, 2 ** Math.floor(Math.log2(Math.max(1, ...totals))));
    while (step >= 1) {
      for (let pass = 0; pass < 100; pass++) {
        let gain = 1e-12; let move: [number, number, number, number] | undefined;
        for (let u = 0; u < units.length; u++) for (let from = 0; from < slots.length; from++) for (let to = 0; to < slots.length; to++) {
          if (from === to || rows[from][u] < step) continue;
          const before = utility(rows[from], from) + utility(rows[to], to);
          rows[from][u] -= step; rows[to][u] += step;
          const diff = utility(rows[from], from) + utility(rows[to], to) - before;
          rows[from][u] += step; rows[to][u] -= step;
          if (diff > gain) { gain = diff; move = [u, from, to, step]; }
        }
        if (!move) break;
        const [u, from, to, n] = move; rows[from][u] -= n; rows[to][u] += n;
      }
      step = Math.floor(step / 2);
    }
    if (rows.some((row, i) => equal ? population(row) < minimum
      : capacity(row) && !(utility(row, i) > 0))) continue;
    const value = score(rows); if (value > bestScore) { bestScore = value; best = rows; }
  }
  if (!best.length && equal && slots.length > 1) {
    // When the minimum cannot be met, keep the strongest remaining options.
    const strongest = [...slots].sort((a,b) => b.lootFactor - a.lootFactor).slice(0, -1);
    return optimizeScavenge(units, slots.filter(s => strongest.includes(s)), minimum, goal, roundLoot);
  }
  if (!best.length) return [];
  return slots.map((slot, i) => {
    const cap = capacity(best[i]);
    return { id: slot.id, units: Object.fromEntries(units.map((u, j) => [u.id, best[i][j]])), capacity: cap, loot: roundLoot(cap * slot.lootFactor), seconds: cap ? slot.duration(cap) : 0 };
  }).filter(row => row.capacity > 0 && row.loot > 0 && row.seconds > 0 && Number.isFinite(row.seconds));
}
