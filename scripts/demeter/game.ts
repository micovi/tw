import type { Counts, FarmData, Options, Order, Target, Village } from "./planner";
import { addCommands, clock, farms, lastPage, sources, templates } from "./readers";

interface GameData {
  player: { id: string | number; sitter?: number | string; name?: string };
  village: { id: string | number };
  units: string[];
  market: string;
  features: { Premium: {active: boolean}; FarmAssistent: {active: boolean} };
}
export type Game = Window & {
  game_data: GameData;
  lang?: Record<string, string>;
  Timing: { getElapsedTimeSinceLoad(): number };
  Accountmanager: {
    send_units_link: string;
    farm: { last_click?: number; templates?: Record<string, Counts> };
  };
  TribalWars: {
    post(url: string, params: null, body: Record<string, number>, ok: (data: {success?: unknown}) => void, fail: (reason: unknown) => void): void;
  };
};
export const controller = window as unknown as Game;
export const blocked = "#login_form, #bot_check, #popup_box_human_check, .captcha, [data-bot-protect='forced']";
const player = String(controller.game_data?.player?.id);
const village = String(controller.game_data?.village?.id);
const sitter = Number(controller.game_data?.player?.sitter ?? 0);
export const delegated = sitter > 0;
export const scope = location.hostname + ":" + (delegated ? "sitter:" + sitter + ":" : "") + player;

function contextMatches(url: URL) {
  const targets = url.searchParams.getAll("t");
  return delegated ? targets.length === 1 && targets[0] === player : !targets.length;
}

function identity(data?: GameData) {
  if (!/^[1-9]\d*$/.test(player) || !/^[1-9]\d*$/.test(village) ||
      !Number.isSafeInteger(sitter) || sitter < 0 || sitter === Number(player) ||
      String(data?.player?.id) !== player || Number(data?.player?.sitter ?? 0) !== sitter ||
      String(data?.village?.id) !== village) throw Error("Account or village changed. Reopen Demeter.");
}

export function verifyPage() {
  const url = new URL(location.href);
  if (url.pathname !== "/game.php" || url.searchParams.get("screen") !== "am_farm" ||
      !document.querySelector("#am_widget_Farm")) throw Error("Open Loot Assistant, then run Demeter again.");
  if (document.querySelector(blocked)) throw Error("Game check or login required. Review this page before restarting.");
  if (!controller.game_data?.player?.id || !controller.game_data.village?.id) throw Error("Wait for Loot Assistant to finish loading and try again.");
  identity(controller.game_data);
  if (!contextMatches(url) || (url.searchParams.has("village") && url.searchParams.get("village") !== village)) {
    throw Error("Cannot verify the active account. Reopen Loot Assistant from the game menu.");
  }
}

export function check() {
  verifyPage();
  const features = controller.game_data.features;
  if (!features?.Premium?.active || !features?.FarmAssistent?.active) throw Error("Premium and Loot Assistant are required.");
  if (!controller.Accountmanager?.farm || typeof controller.TribalWars?.post !== "function") throw Error("Loot Assistant is still loading. Try again.");
  if (localStorage.getItem("twr.engineFarm") === "1") throw Error("Stop the active TWR farming job first.");
  if (document.querySelector(".farmGodContent")) throw Error("Close the existing FarmGod plan first.");
}

export function endpoint(screen: string, params: Record<string, string> = {}) {
  const url = new URL("/game.php", location.origin);
  url.search = new URLSearchParams({ village, screen, ...params }).toString();
  if (delegated) url.searchParams.set("t", player);
  return url.href;
}

export function sleep(ms: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", stop); resolve(); }, ms);
    signal.addEventListener("abort", stop, {once:true});
  });
}

async function get(path: string, signal: AbortSignal) {
  check();
  const response = await fetch(path, { mode: "same-origin", credentials: "same-origin", cache: "no-store", redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) });
  if (!response.ok) throw Error("Game request failed (HTTP " + response.status + ").");
  const text = await response.text();
  signal.throwIfAborted();
  return text;
}

export async function groups(signal: AbortSignal) {
  const menu = JSON.parse(await get(endpoint("groups", { ajax: "load_group_menu" }), signal));
  const names = new Map<number, string>([[0, "All villages"]]);
  for (const entry of menu.result) {
    const id = Number(entry.group_id);
    if (entry.type !== "separator" && Number.isSafeInteger(id) && id > 0) names.set(id, String(entry.name));
  }
  return names;
}

function readPage(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  if (doc.querySelector(blocked)) throw Error("Game check or login required.");
  const raw = [...doc.scripts].map(s => s.textContent).join("\n").match(/TribalWars\.updateGameData\((\{[^\n]+?\})\s*\);/);
  if (!raw) throw Error("Cannot verify the account on the overview page.");
  identity(JSON.parse(raw[1]));
  return doc;
}

export async function collect(options: Options, signal: AbortSignal): Promise<FarmData> {
  const original = document;
  const guard = () => {
    signal.throwIfAborted();
    check();
    if (document !== original) throw Error("The assistant reloaded while reading the plan.");
  };
  guard();
  if (options.group && !(await groups(signal)).has(options.group)) throw Error("Village group unavailable. Reopen Demeter.");
  const xml = new DOMParser().parseFromString(await get("/interface.php?func=get_unit_info", signal), "application/xml");
  const speeds: Counts = {};
  for (const node of xml.querySelectorAll("config > *")) {
    const minutes = Number(node.querySelector("speed")?.textContent);
    if (minutes > 0 && Number.isFinite(minutes)) speeds[node.localName] = minutes;
  }
  if (!Object.keys(speeds).length) throw Error("Unit speeds unavailable.");
  const villages = new Map<number, Village>();
  const targets = new Map<string, Target>();
  const arrivals = new Map<string, number[]>();
  let slots: FarmData["templates"] = {};
  // Keep reads sequential. Pagination can grow as later navigation links appear.
  async function pages(screen: string, params: Record<string,string>, read: (doc: Document, page: number) => void) {
    const farm = screen === "am_farm";
    let last = 0;
    for (let page = 0; page <= last; page++) {
      await sleep(200, signal);
      guard();
      const url = endpoint(screen, { ...params, [farm ? "Farm_page" : "page"]: String(page) });
      const doc = readPage(await get(url, signal));
      last = Math.max(last, lastPage(doc, farm));
      read(doc, page);
    }
  }
  await pages("overview_villages", { mode: "combined", group: String(options.group) }, doc => {
    const selected = doc.querySelector<HTMLElement>(".group-menu-item.selected[data-group-id]")?.dataset.groupId;
    if (selected != null && Number(selected) !== options.group) throw Error("The group on the overview changed.");
    for (const v of sources(doc, controller.game_data.units)) villages.set(v.id, v);
  });
  if (!villages.size) throw Error("No source villages found. Check your group and combined overview.");
  await pages("am_farm", {}, (doc, page) => {
    if (doc.querySelector<HTMLInputElement>("#all_village_checkbox")?.checked) throw Error("Disable the filter for attacks from this village only.");
    if (!page) slots = templates(doc, speeds, controller.Accountmanager.farm.templates);
    for (const t of farms(doc)) targets.set(t.coord, t);
  });
  if (options.newBarbs && controller.game_data.market === "nl") {
    guard();
    const map = await get("/map/village.txt", signal);
    for (const line of map.split(/\r?\n/)) {
      const [id, , x, y, owner] = line.split(",");
      const coord = Number(x) + "|" + Number(y);
      if (owner === "0" && Number(id) > 0 && !targets.has(coord)) {
        targets.set(coord, { id: Number(id), coord, full: false, report: "new" });
      }
    }
  }
  await pages("overview_villages", { mode: "commands", type: "attack", group: "0" }, doc => {
    addCommands(doc, arrivals, controller.lang ?? {});
  });
  guard();
  return { sources: [...villages.values()], targets: [...targets.values()], arrivals, templates: slots, now: clock(original) };
}

const uncertain = "Unconfirmed send. Check outgoing commands before restarting.";
export class OrderRefused extends Error {
  constructor(public readonly reason: string) {
    super("Game refused the order. " + reason.slice(0, 180));
  }
}
export async function dispatch(order: Order, signal: AbortSignal, verify: () => void,
  options?: { minGapMs: number; beforePost: () => void }) {
  check();
  const game = controller;
  const { farm, send_units_link } = game.Accountmanager;
  const url = new URL(send_units_link, location.href);
  if (url.origin !== location.origin || url.pathname !== "/game.php" || !contextMatches(url) ||
      url.searchParams.get("screen") !== "am_farm" || !url.searchParams.has("village")) throw Error("Invalid Loot Assistant action.");
  url.searchParams.set("village", String(order.source.id));
  const minGap = Math.max(200, options?.minGapMs ?? 200);
  const remaining = () => farm.last_click == null ? 0 : minGap - (game.Timing.getElapsedTimeSinceLoad() - farm.last_click);
  if (remaining() > 0) await sleep(Math.ceil(remaining()), signal);
  signal.throwIfAborted();
  verify();
  if (remaining() > 0) throw Error("Loot Assistant is busy.");
  const reserved = JSON.parse(localStorage.getItem("twr.timed.reservations.v1") ?? "[]");
  if (!Array.isArray(reserved) || reserved.includes(order.source.id)) throw Error("Village reserved for a timed command.");
  const active = farm.templates?.["t_" + order.template.id];
  if (active && [...new Set([...Object.keys(active), ...Object.keys(order.template.units)])]
    .some(unit => Number(active[unit] || 0) !== (order.template.units[unit] || 0))) throw Error("Template changed. Recalculate.");
  signal.throwIfAborted();
  options?.beforePost();
  // Once submitted, wait even on Stop so a new session cannot race an in-flight command.
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error(uncertain)), 15000);
    const fail = (reason: unknown) => {
      clearTimeout(timer);
      reject(typeof reason === "string" && reason.trim() ? new OrderRefused(reason.trim()) : Error(uncertain));
    };
    farm.last_click = game.Timing.getElapsedTimeSinceLoad();
    try {
      game.TribalWars.post(url.pathname + url.search, null, {
        source: order.source.id, target: order.target.id, template_id: order.template.id,
      }, reply => { clearTimeout(timer); if (reply?.success) resolve(); else fail(null); }, fail);
    } catch { fail(null); }
  });
}
