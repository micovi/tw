import { arrival, clock, lastPage } from "../demeter/readers";

export type Hit = { from: string; to: string; attacker: string; unit: string; at: number; precise: boolean };
export type Report = { owner: string; player: string; hits: Hit[]; scope: string };
export type Account = { player: {id: string | number; name: string; ally: string | number; sitter?: number | string; incomings?: number | string};
  village: {id: string | number; coord?: string; x?: number; y?: number} };
export type Game = Window & {game_data: Account; lang?: Record<string,string>};
const blocked = "#login_form, #bot_check, #popup_box_human_check, .captcha, [data-bot-protect='forced']";
const coord = (value: string) => value.match(/\b\d{1,3}\|\d{1,3}\b/g)?.at(-1);
const units = ["Attack","Noble","Spy","Ram","Axe","Sword","Spear","Light cavalry","Heavy cavalry","Catapult"];
const validCoord = (s: unknown) => typeof s === "string" && /^\d{1,3}\|\d{1,3}$/.test(s);
const validName = (s: unknown) => typeof s === "string" && s.length > 0 && s.length <= 100 && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(s);
export function valid(r: Report) {
  return r && typeof r.owner === "string" && /^[1-9]\d{0,14}$/.test(r.owner) && validName(r.player) &&
    (r.scope === "All" || validCoord(r.scope)) && Array.isArray(r.hits) && r.hits.length <= 2000 &&
    r.hits.every(h => h && (h.from === "?" || validCoord(h.from)) && validCoord(h.to) && validName(h.attacker)
      && units.includes(h.unit) && Number.isSafeInteger(h.at) && h.at > 0 && h.at < 4102444800000 && typeof h.precise === "boolean");
}
export function identify(data: Account) {
  const {player:p,village:v} = data;
  if (![p.id,p.ally,v.id].every(x => /^[1-9]\d*$/.test(String(x))) || !validName(p.name)) throw Error("Join a tribe and open your village or Incomings first.");
  const sitter = Number(p.sitter ?? 0);
  const target = new URL(location.href).searchParams.getAll("t");
  if (sitter < 0 || !Number.isSafeInteger(sitter) || sitter === Number(p.id) ||
      (sitter ? target.length !== 1 || target[0] !== String(p.id) : target.length)) throw Error("Cannot verify this sitter session.");
  return {context: location.hostname + ":" + p.ally, owner:String(p.id), player:p.name, sitter,
    village:String(v.id), home:coord(v.coord || (v.x + "|" + v.y))};
}
export type Identity = ReturnType<typeof identify>;
export function verify(id: Identity) {
  const current = identify((window as unknown as Game).game_data);
  if (document.querySelector(blocked) || current.owner !== id.owner || current.context !== id.context ||
      current.sitter !== id.sitter || current.village !== id.village) throw Error("Game check or account change. Reopen Aegis.");
}

export function parse(doc: Document, home?: string, lang: Record<string,string> = {}) {
  const hits = new Map<string,Hit>();
  const selector = home ? "#commands_incomings tr, #show_incoming_units tr" : "#incomings_table tr";
  for (const row of doc.querySelectorAll<HTMLTableRowElement>(selector)) {
    const cells = row.cells;
    const first = cells[0];
    if (!first || first.tagName === "TH" || first.querySelector("table")) continue;
    const command = first.querySelector<HTMLElement>("[data-command-id], [data-command-type]");
    const type = command?.dataset.commandType;
    if (type ? type !== "attack" : !first.querySelector('img[src*="/command/attack"], img[src*="/command/snob"]')) continue;
    const label = first.querySelector(".quickedit-label")?.textContent?.trim() || first.textContent?.trim() || "";
    const id = command?.dataset.commandId || first.querySelector<HTMLElement>(".quickedit[data-id]")?.dataset.id
      || first.querySelector("a[href*='info_command']")?.getAttribute("href")?.match(/[?&]id=(\d+)/)?.[1];
    const to = home || coord(cells[1]?.textContent || "");
    const from = home ? coord(label) : coord(cells[2]?.textContent || "");
    const attacker = home ? label.match(/\|\s*player\s+([^|]+)/i)?.[1].trim() : cells[3]?.textContent?.trim();
    if (!id || !to || (!home && (!from || !attacker))) throw Error("Incomplete attack row. Check the Incomings layout.");
    const unit = first.querySelector('img[src*="/snob."], img[src*="/unit_snob."]') || /^(noble(man)?|nobil)\b/i.test(label)
      ? "Noble" : units.find(u => label.split("|")[0].trim().toLowerCase() === u.toLowerCase()) || "Attack";
    const text = (cells[home ? 1 : 5]?.textContent || "").replace(/\s+/g," ").trim();
    const ms = text.match(/\d{1,2}:\d\d:\d\d\s*[:.]\s*(\d{3})\b/);
    const at = arrival(text,clock(doc),lang)*1000 + Number(ms?.[1] || 0);
    hits.set(id,{from:from || "?",to,attacker:attacker || "Unknown",unit,at,precise:!!ms});
  }
  return hits;
}

export function readPage(doc: Document, id: Identity, lang?: Record<string,string>) {
  const json = Array.from(doc.scripts).map(s => s.textContent?.match(/TribalWars\.updateGameData\(\s*(\{.*?\})\s*\);/s)?.[1]).find(Boolean);
  if (!json || doc.querySelector(blocked)) throw Error("Cannot verify Incomings. Check your login and game prompts.");
  const data = JSON.parse(json) as Account;
  const p = data.player;
  if (String(p.id) !== id.owner || location.hostname + ":" + p.ally !== id.context ||
      Number(p.sitter ?? 0) !== id.sitter || String(data.village.id) !== id.village) throw Error("Unexpected account or village.");
  const fields = doc.querySelectorAll<HTMLInputElement>("input[name]");
  for (const f of fields) {
    if (f.type === "hidden" || !(f.name.startsWith("filters[") || f.name.startsWith("filter_icon[") || f.name === "filter_attack_type")) continue;
    if (f.type === "checkbox" ? f.checked : f.type === "radio" ? f.checked && f.value !== "0" : !!f.value.trim())
      throw Error("Clear your attack filters in Incomings first.");
  }
  const count = Number(p.incomings);
  if (!Number.isSafeInteger(count) || count < 0 || (!doc.querySelector("#incomings_table") &&
      (count || !doc.querySelector('form[action*="mode=incomings"],a[href*="mode=incomings"]')))) throw Error("Full Incomings unavailable. Try sharing this village.");
  const hits = parse(doc,undefined,lang);
  let last = lastPage(doc,false);
  for (const option of doc.querySelectorAll("select option")) {
    const page = option.getAttribute("value")?.match(/[?&]page=(\d+)/)?.[1];
    if (page) last = Math.max(last,Number(page));
  }
  return {hits,count,last};
}

export async function scan(id: Identity) {
  const all = new Map<string, Hit>();
  let last = 0, expected = 0;
  for (let page = 0; page <= last; page++) {
    verify(id);
    const url = new URL("/game.php",location.origin);
    url.search = new URLSearchParams({village:id.village,screen:"overview_villages",mode:"incomings",
      type:"unignored",subtype:"attacks",group:"0",page:String(page)}).toString();
    if (id.sitter) url.searchParams.set("t",id.owner);
    const r = await fetch(url.href,{credentials:"same-origin",mode:"same-origin",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
    if (!r.ok) throw Error("Could not read Incomings.");
    const doc = new DOMParser().parseFromString(await r.text(),"text/html");
    const result = readPage(doc,id,(window as unknown as Game).lang);
    if (!page) expected = result.count;
    last = Math.max(last,result.last);
    if (last >= 25 || result.count !== expected) throw Error("Incomings changed or exceeds 25 pages. Refresh and retry.");
    for (const [key,hit] of result.hits) all.set(key,hit);
  }
  if (all.size !== expected) throw Error("Incomplete list. Check filters, groups and hidden attacks, then retry.");
  return Array.from(all.values());
}
