// Reuse the repository's verified account/sitter context, native Loot Assistant
// dispatch, cross-tab lock, request guards, template and outgoing-command readers.
import { check, collect, controller, dispatch, OrderRefused, scope, sleep } from "../demeter/game";
import { defaults as farmDefaults } from "../demeter/planner";
import { exclusive } from "../demeter/runner";
import { SEND_GAP_MS, parseMap, planNew, playOrders, type Ledger, type NewOrder, type Settings } from "./planner";

export { check, controller, exclusive, scope };
const key = "micovi.new-barbs.v1:" + location.hostname + ":" + String(controller.game_data?.player?.id);
function ledger(): Ledger {
  const value = JSON.parse(localStorage.getItem(key) || "{}");
  if (!value || Array.isArray(value) || typeof value !== "object") throw Error("Invalid attack history.");
  return value;
}
function recordConfirmed(order: NewOrder) {
  const all = ledger();
  all[order.target.id] = {state:"confirmed", at:Date.now()};
  localStorage.setItem(key,JSON.stringify(all));
}
async function scan(opts: Settings, signal: AbortSignal, remaining?: NewOrder[]) {
  check();
  const data = await collect({...farmDefaults, template:opts.slot, newBarbs:false},signal);
  const response = await fetch(new URL("/map/village.txt",location.origin),{
    credentials:"same-origin",mode:"same-origin",cache:"no-store",redirect:"error",
    signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])
  });
  if (!response.ok) throw Error("Cannot read world map (HTTP "+response.status+").");
  const map = parseMap(await response.text());
  signal.throwIfAborted(); check();
  // Limit candidates before applying troop capacity. A newly discovered village
  // must never displace a reviewed target on resume.
  const allowed = remaining && new Map(remaining.map(o => [o.target.id, o.target.coord]));
  const source = Number(controller.game_data.village.id);
  const candidates = allowed ? map.filter(v => v.id === source || allowed.get(v.id) === v.coord) : map;
  return planNew(data,candidates,source,Number(controller.game_data.player.id),opts,ledger());
}
export type Scan = Awaited<ReturnType<typeof scan>> & { at:number; confirmed:number; started:boolean };
export async function preview(opts: Settings,signal:AbortSignal):Promise<Scan> {
  const result=await scan(opts,signal);
  return {...result,at:Date.now(),confirmed:0,started:false};
}

export class RateLimited extends Error {}

async function submit(order: NewOrder, signal: AbortSignal) {
  let pending: Ledger[number] | undefined;
  try {
    await dispatch(order,signal,check,{
      minGapMs:SEND_GAP_MS,
      beforePost() {
        const all = ledger();
        if (Object.hasOwn(all,order.target.id)) throw Error("Target already recorded by another session.");
        pending = { state:"pending", at:Date.now() };
        all[order.target.id] = pending;
        localStorage.setItem(key,JSON.stringify(all));
      },
    });
  } catch (error) {
    // Release only this attempt when the game explicitly rejected it for pacing.
    // Timeouts, malformed responses and old pending records are never cleared.
    if (pending && error instanceof OrderRefused &&
        /no more than \d+ attacks may be sent per second/i.test(error.reason)) {
      const all = ledger();
      const entry = all[order.target.id];
      if (entry?.state === "pending" && entry.at === pending.at) {
        delete all[order.target.id];
        localStorage.setItem(key,JSON.stringify(all));
        throw new RateLimited(error.message + " Wait a moment, then retry.");
      }
    }
    throw error;
  }
}

export async function run(batch: Scan, opts: Settings, signal: AbortSignal,
  report:(message:string,orders:NewOrder[])=>void) {
  check();
  if (!batch.started && Date.now()-batch.at > 300000) throw Error("Preview expired. Scan again.");
  batch.started = true;
  report("Rechecking reports, troops, session and map…",batch.orders);
  const fresh = await scan(opts,signal,batch.orders);
  const orders = fresh.orders;
  const previous = batch.orders[0]?.template;
  const current = orders[0]?.template;
  if (previous && current && (previous.id !== current.id ||
      [...new Set([...Object.keys(previous.units),...Object.keys(current.units)])]
        .some(unit => previous.units[unit] !== current.units[unit]))) {
    batch.orders = [];
    throw Error("Template changed. Scan again to review the new orders.");
  }
  batch.orders = orders;
  const now=Date.now();
  report(orders.length+" targets ready",orders);
  await playOrders(orders,signal,{
    now:()=>performance.now(),sleep,
    before:()=>{
      check();
      if(Date.now()-now>300000)throw Error("Session paused. Continue to refresh the plan.");
    },
    send:submit,
    confirmed:(order,count)=>{
      recordConfirmed(order);
      batch.confirmed++;
      batch.orders = orders.slice(count);
      report(batch.confirmed+" confirmed · "+batch.orders.length+" left",batch.orders);
    }
  });
  return batch.confirmed;
}

// Leave uncertain orders in storage, but remove them from the resumable queue.
export function remainingOrders(batch: Scan) {
  const all = ledger();
  batch.orders = batch.orders.filter(o => !Object.hasOwn(all,o.target.id));
  return batch.orders;
}
