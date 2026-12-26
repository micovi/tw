import type { Counts, FarmData, Target, Village } from "./planner";

function coord(text = "") {
  const match = text.match(/\d{1,3}\|\d{1,3}/g)?.at(-1);
  return match?.split("|").map(Number).join("|");
}
function positiveId(raw: unknown) {
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < 1) throw Error("Invalid village or template ID.");
  return n;
}
export function sources(doc: Document, unitOrder: string[]): Village[] {
  const villages: Village[] = [];
  for (const row of doc.querySelectorAll("#combined_table tr, .overview-container > div")) {
    const id = row.querySelector<HTMLElement>(".quickedit-vn")?.dataset.id;
    if (!id || row.querySelector(".bonus_icon_33")) continue;
    const label = row.querySelector<HTMLElement>(".quickedit-label");
    const location = coord(label?.textContent ?? "");
    if (!location) throw Error("Cannot read village coordinates.");
    const units: Counts = {};
    row.querySelectorAll(".unit-item, .overview-units-row .unit-row-item").forEach((cell, index) => {
      const match = cell.querySelector("img")?.getAttribute("src")?.match(/unit_(\w+)/);
      const key = match?.[1] ?? unitOrder[index];
      const raw = (cell.querySelector(".unit-row-name") ?? cell).textContent ?? "";
      if (key && /^[\d.,\s]+$/.test(raw)) units[key] = Number(raw.replace(/\D/g, ""));
    });
    villages.push({ id: positiveId(id), coord: location, name: label?.dataset.text || location, units });
  }
  return villages;
}

export function farms(doc: Document): Target[] {
  if (!doc.querySelector("#plunder_list, #am_widget_Farm")) throw Error("Loot Assistant is unavailable.");
  const targets: Target[] = [];
  for (const row of doc.querySelectorAll('#plunder_list tr[id^="village_"]')) {
    const location = coord(row.querySelector('a[href*="screen=report"], a[href*="screen=info_village"]')?.textContent ?? "");
    // The game lists some reports without a result dot. The village is still known.
    const dot = row.querySelector('img[src*="/dots/"]');
    const report = dot ? dot.getAttribute("src")?.match(/\/dots\/([a-z_]+)/)?.[1] : "unknown";
    if (!location || !report) throw Error("Cannot verify a farm report. Check the Loot Assistant filters.");
    targets.push({ coord: location, id: positiveId(row.id.slice(8)), report, full: !!row.querySelector('img[src*="max_loot/1"]') });
  }
  return targets;
}

export function templates(doc: Document, speeds: Counts, saved: Record<string, Counts> = {}) {
  const result: FarmData["templates"] = {};
  for (const slot of ["a", "b"] as const) {
    const form = doc.querySelector('form[action*="action=edit_all"]');
    const row = form?.querySelector(".farm_icon_" + slot)?.closest("tr")?.nextElementSibling;
    const input = row?.querySelector<HTMLInputElement>('input[type=hidden][name*="template"][name*="[id]"]');
    const button = doc.querySelector('#plunder_list .farm_icon_' + slot + '[onclick*="sendUnits"]');
    const raw = input?.value ?? button?.getAttribute("onclick")?.match(/sendUnits\(\s*this,\s*\d+,\s*(\d+)/)?.[1];
    if (!raw) continue;
    const id = positiveId(raw);
    const counts: Counts = {};
    for (const field of row?.querySelectorAll<HTMLInputElement>('input[type=text],input[type=number]') ?? []) {
      const unit = field.name.split("[")[0].trim();
      if (unit && Number(field.value)) counts[unit] = Number(field.value);
    }
    const units: Counts = {};
    let speed = 0;
    for (const [unit, n] of Object.entries(input ? counts : saved["t_" + id] ?? counts)) {
      if (!Number(n)) continue;
      if (!(speeds[unit] > 0) || !Number.isSafeInteger(Number(n)) || Number(n) < 0) throw Error("Check template " + slot.toUpperCase() + ".");
      units[unit] = Number(n);
      speed = Math.max(speed, speeds[unit]);
    }
    if (speed > 0) result[slot] = { id, units, speed };
  }
  return result;
}

const day = 86400;
export function clock(doc: Document) {
  const date = doc.querySelector("#serverDate")?.textContent?.match(/(\d+)\/(\d+)\/(\d{4})/);
  const time = doc.querySelector("#serverTime")?.textContent?.match(/(\d+):(\d+):(\d+)/);
  if (!date || !time) throw Error("Server clock unavailable.");
  return Date.UTC(+date[3], +date[2]-1, +date[1], +time[1], +time[2], +time[3]) / 1000;
}

export function arrival(text: string, now: number, lang: Record<string, string>) {
  const time = text.match(/(\d{1,2}):(\d\d):(\d\d)/);
  if (!time) throw Error("Cannot read an outgoing arrival time.");
  const seconds = +time[1] * 3600 + +time[2] * 60 + +time[3];
  const date = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})?/);
  if (date) {
    const year = Number(date[3]) || new Date(now*1000).getUTCFullYear();
    const at = (y: number) => Date.UTC(y, +date[2]-1, +date[1]) / 1000 + seconds;
    return !date[3] && at(year) < now - day ? at(year + 1) : at(year);
  }
  const prefix = text.slice(0, time.index).trim().toLowerCase();
  const matches = (key: string, english: string) => {
    const pattern = lang[key]?.split("%s")[0]?.trim().toLowerCase();
    return prefix.startsWith(english) || !!pattern && prefix.includes(pattern);
  };
  const midnight = now - now % day;
  if (matches("57d28d1b211fddbb7a499ead5bf23079", "tomorrow")) return midnight + day + seconds;
  if (matches("aea2b0aa9ae1534226518faaefffdaad", "today") || !prefix) return midnight + seconds;
  throw Error("Unrecognized command date.");
}

export function addCommands(doc: Document, arrivals: FarmData["arrivals"], lang: Record<string, string>) {
  for (const row of doc.querySelectorAll<HTMLTableRowElement>("#commands_table tr")) {
    const label = row.querySelector(".quickedit-label, .quickedit[data-id]");
    const type = row.querySelector<HTMLElement>("[data-command-type]")?.dataset.commandType;
    if (!label || type && type !== "attack") continue;
    const key = coord(label.textContent ?? "");
    if (!key) throw Error("An outgoing attack has no target coordinates. Check renamed commands.");
    const times = arrivals.get(key) ?? [];
    times.push(arrival(row.cells[2]?.textContent ?? "", clock(doc), lang));
    arrivals.set(key, times);
  }
}

export function lastPage(doc: Document, farm: boolean) {
  let last = 0;
  const selector = farm ? "#plunder_list_nav .paged-nav-item, #am_widget_Farm .paged-nav-item" : ".paged-nav-item";
  for (const item of doc.querySelectorAll(selector)) {
    const href = item.getAttribute("href") || "";
    const query = href.match(farm ? /[?&]Farm_page=(\d+)/ : /[?&]page=(\d+)/);
    const visible = item.textContent?.match(/^\s*\[?(\d+)\]?\s*$/);
    last = Math.max(last, query ? +query[1] : visible ? +visible[1]-1 : 0);
    for (const option of item.closest("td")?.querySelectorAll("select option") ?? []) {
      const value = option.getAttribute("value")?.match(/(?:^|[?&]page=)(\d+)$/);
      if (value) last = Math.max(last, +value[1]);
    }
  }
  if (last > 1000) throw Error("Unexpected pagination. Check your overview.");
  return last;
}
