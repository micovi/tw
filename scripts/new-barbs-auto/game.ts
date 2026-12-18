// Reuse the repository's verified account/sitter context, native Loot Assistant
// dispatch, cross-tab lock, request guards, template and outgoing-command readers.
import { check, collect, controller, dispatch, scope, sleep } from "../demeter/game";
import { defaults as farmDefaults } from "../demeter/planner";
import { exclusive } from "../demeter/runner";
import { parseMap, planNew, playOrders, type Ledger, type NewOrder, type Settings } from "./planner";

export { check, controller, exclusive, scope };
const key = "micovi.new-barbs.v1:" + location.hostname + ":" + String(controller.game_data?.player?.id);
function ledger(): Ledger {
  const value = JSON.parse(localStorage.getItem(key) || "{}");
  if (!value || Array.isArray(value) || typeof value !== "object") throw Error("Invalid attack history.");
  return value;
}
function record(order: NewOrder, state: "pending" | "confirmed") {
  const all = ledger();
  all[order.target.id] = {state, at:Date.now()};
  localStorage.setItem(key,JSON.stringify(all));
}
async function scan(opts: Settings, signal: AbortSignal) {
  check();
  const data = await collect({...farmDefaults, template:opts.slot, newBarbs:false},signal);
  const response = await fetch(new URL("/map/village.txt",location.origin),{
    credentials:"same-origin",mode:"same-origin",cache:"no-store",redirect:"error",
    signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])
  });
  if (!response.ok) throw Error("Cannot read world map (HTTP "+response.status+").");
  const map = parseMap(await response.text());
  signal.throwIfAborted(); check();
  return planNew(data,map,Number(controller.game_data.village.id),Number(controller.game_data.player.id),opts,ledger());
}
export type Scan = Awaited<ReturnType<typeof scan>> & { at:number };
export async function preview(opts: Settings,signal:AbortSignal):Promise<Scan> {
  const result=await scan(opts,signal);
  return {...result,at:Date.now()};
}
export async function run(previewed:Scan, opts:Settings, signal:AbortSignal,
  report:(message:string,confirmed:number,orders:NewOrder[])=>void) {
  check();
  if(Date.now()-previewed.at>300000)throw Error("Preview expired. Scan again.");
  report("Rechecking reports, troops, session and map…",0,previewed.orders);
  const fresh=await scan(opts,signal);
  // Never send a target not included in the user-visible preview.
  const allowed=new Set(previewed.orders.map(o=>o.target.id));
  const orders=fresh.orders.filter(o=>allowed.has(o.target.id));
  const now=Date.now();
  report(orders.length+" targets ready",0,orders);
  return playOrders(orders,signal,{
    now:()=>performance.now(),sleep,
    before:order=>{
      check();
      if(Date.now()-now>300000)throw Error("Session expired. Scan again.");
      if(Object.hasOwn(ledger(),order.target.id))throw Error("Target already recorded by another session.");
      record(order,"pending");
    },
    send:(order,s)=>dispatch(order,s,()=>{
      check();
      // The order was recorded as pending before dispatch; no blind retries.
      if(ledger()[order.target.id]?.state!=="pending")throw Error("Attack history changed.");
    }),
    confirmed:(order,count)=>{
      record(order,"confirmed");
      report(count+" / "+orders.length+" confirmed",count,orders.slice(count));
    }
  });
}
