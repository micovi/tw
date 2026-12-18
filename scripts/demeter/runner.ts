import { check, collect, dispatch, scope, sleep } from "./game";
import { gapMs, fits, plan, type FarmData, type Options, type Order } from "./planner";
import { clock } from "./readers";

export interface Round {
  data: FarmData;
  orders: Order[];
  doc: Document;
  created: number;
}
// A freshly confirmed order may take time to appear in the overview.
const confirmed = new Map<string, number[]>();

export async function makeRound(options: Options, signal: AbortSignal) {
  const data = await collect(options, signal);
  for (const [coord, times] of confirmed) {
    const current = times.filter(t => t >= data.now);
    if (!current.length) { confirmed.delete(coord); continue; }
    confirmed.set(coord, current);
    data.arrivals.set(coord, [...new Set([...(data.arrivals.get(coord) ?? []), ...current])]);
  }
  return { data, orders: plan(data, options), doc: document, created: Date.now() };
}

export async function sendOrder(round: Round, order: Order, options: Options, signal: AbortSignal) {
  const key = order.target.coord;
  const times = round.data.arrivals.get(key) ?? [];
  let eta = 0;
  await dispatch(order, signal, () => {
    check();
    if (document !== round.doc || Date.now() - round.created > 300000 || !round.orders.includes(order)) {
      throw Error("Plan expired. Recalculate before sending.");
    }
    eta = clock(round.doc) + order.travel;
    if (!fits(times, order.target, eta, options.interval)) throw Error("Arrival times changed. Recalculate the plan.");
  });
  confirmed.set(key, [...(confirmed.get(key) ?? []), eta]);
  times.push(eta);
  round.data.arrivals.set(key, times);
  round.orders.splice(round.orders.indexOf(order), 1);
}

export async function exclusive(task: () => Promise<void>) {
  if (!navigator.locks) throw Error("Web Locks are required to prevent duplicate runs.");
  await navigator.locks.request("twr.farmgod:" + scope, { ifAvailable: true }, async lock => {
    if (!lock) throw Error("A farming session is already running in another tab.");
    await task();
  });
}

// Each round reads fresh game pages. The original document owns the session.
export async function continuous(options: Options, signal: AbortSignal,
  report: (message: string, orders?: Order[]) => void) {
  let sent = 0;
  for (let cycle = 1; ; cycle++) {
    signal.throwIfAborted();
    check();
    const update = (message: string, orders?: Order[]) => report("Round " + cycle + " · " + message, orders);
    update("Reading villages, reports and arrivals…", []);
    const round = await makeRound(options, signal);
    const total = round.orders.length;
    update(total + " planned", round.orders.slice());
    while (round.orders.length) {
      signal.throwIfAborted();
      await sendOrder(round, round.orders[0], options, signal);
      sent++;
      update((total - round.orders.length) + " / " + total + " confirmed · " + sent + " this session", round.orders.slice());
      if (round.orders.length) await sleep(gapMs, signal);
    }
    const next = Date.now() + 300000 + Math.round(Math.random() * 300000);
    const time = new Date(next).toLocaleTimeString("en-GB");
    update((total ? total + " confirmed" : "No eligible targets") + " · " + sent + " this session · Next check at " + time);
    while (Date.now() < next) {
      await sleep(Math.min(2000, next - Date.now()), signal);
      check();
    }
  }
}
