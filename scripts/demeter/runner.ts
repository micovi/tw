import { blocked, check, collect, controller, dispatch, endpoint, scope, sleep, type Game } from "./game";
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

export async function makeRound(game: Game, options: Options, signal: AbortSignal) {
  const data = await collect(game, options, signal);
  for (const [coord, times] of confirmed) {
    const current = times.filter(t => t >= data.now);
    if (!current.length) { confirmed.delete(coord); continue; }
    confirmed.set(coord, current);
    data.arrivals.set(coord, [...new Set([...(data.arrivals.get(coord) ?? []), ...current])]);
  }
  return { data, orders: plan(data, options), doc: game.document, created: Date.now() };
}

export async function sendOrder(game: Game, round: Round, order: Order, options: Options, signal: AbortSignal) {
  const key = order.target.coord;
  const times = round.data.arrivals.get(key) ?? [];
  let eta = 0;
  await dispatch(game, order, signal, () => {
    check(controller);
    check(game);
    if (game.document !== round.doc || Date.now() - round.created > 300000 || !round.orders.includes(order)) {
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

async function waitForAssistant(game: Game, previous: Document | undefined, signal: AbortSignal) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    if (game.closed) throw Error("Assistant tab closed.");
    const doc = game.document;
    if (doc.querySelector(blocked)) throw Error("Game check or login required. Review the assistant tab.");
    if (doc !== previous && game.location.href !== "about:blank" && doc.readyState === "complete" &&
        game.game_data && game.Accountmanager?.farm && typeof game.TribalWars?.post === "function") {
      check(game);
      return;
    }
    await sleep(250, signal);
  }
  throw Error("Loot Assistant did not finish loading. Check the second tab.");
}

export function openAssistant() {
  check(controller);
  const tab = window.open(endpoint("am_farm"), "_blank") as Game | null;
  if (!tab) throw Error("Allow a second tab for this site and try again.");
  return tab;
}

export async function continuous(game: Game, options: Options, signal: AbortSignal,
  report: (message: string, orders?: Order[]) => void) {
  let previous: Document | undefined;
  let sent = 0;
  for (let cycle = 1; ; cycle++) {
    const prefix = "Round " + cycle + " · ";
    report(prefix + "Loading Loot Assistant…", []);
    await waitForAssistant(game, previous, signal);
    const doc = game.document;
    const notice = doc.createElement("div");
    notice.style.cssText = "background:#284630;color:#fff4d2;padding:10px;font:14px Arial";
    const stop = doc.createElement("button");
    stop.type = "button";
    stop.className = "btn";
    stop.textContent = "Stop Demeter";
    stop.onclick = () => controller.dispatchEvent(new Event("demeter-stop"));
    const status = doc.createElement("span");
    notice.append(stop, status);
    doc.querySelector("#am_widget_Farm")!.before(notice);
    const update = (message: string, orders?: Order[]) => {
      status.textContent = "  Demeter · " + prefix + message;
      report(prefix + message, orders);
    };
    try {
      update("Reading villages, reports and arrivals…");
      const round = await makeRound(game, options, signal);
      const total = round.orders.length;
      update(total + " planned", round.orders.slice());
      while (round.orders.length) {
        signal.throwIfAborted();
        await sendOrder(game, round, round.orders[0], options, signal);
        sent++;
        update((total - round.orders.length) + " / " + total + " confirmed · " + sent + " this session", round.orders.slice());
        if (round.orders.length) await sleep(gapMs, signal);
      }
      const next = Date.now() + 300000 + Math.round(Math.random() * 300000);
      const time = new Date(next).toLocaleTimeString("en-GB");
      update((total ? total + " confirmed" : "No eligible targets") + " · " + sent + " this session · Refresh at " + time);
      while (Date.now() < next) {
        await sleep(Math.min(2000, next - Date.now()), signal);
        check(controller);
        check(game);
        if (doc !== game.document) throw Error("Assistant tab changed. Restart the session.");
      }
      signal.throwIfAborted();
      previous = doc;
      game.location.reload();
    } finally { notice.remove(); }
  }
}
