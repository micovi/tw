import { test, expect } from "bun:test";
import { Window } from "happy-dom";
import { metadata, prices, responses } from "./fixtures";
import { copyName, exportProfile, importProfile } from "../core/calculator-profiles";
import { simulateVillage, type CalculatorWorld } from "../core/building-unit-calculator";

const code = await Bun.file("dist/village-simulator.js").text();
function setup(locale: string) {
  const w = new Window({
    url: "https://world.example/game.php",
    settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true },
  });
  const calls: string[] = [];
  const data = metadata(locale);
  Object.assign(w, {
    game_data: data,
    TribalWars: { get(screen: string, query: { screen: string }, done: Function) {
      calls.push(screen + "/" + query.screen);
      done({ unit_data: prices });
    } },
    fetch: async (path: string) => {
      calls.push(path);
      const xml = responses[path.split("=")[1]];
      return { ok: !!xml, text: async () => xml };
    },
  });
  const root = () => (w.document as unknown as Document).getElementById("twr-calculator")?.shadowRoot;
  const field = (name: string) => root()?.querySelector(`input[aria-label="${name}"]`) as unknown as HTMLInputElement;
  const button = (name: string) => [...(root()?.querySelectorAll("button") ?? [])].find(b => b.textContent === name);
  return { w, root, data, field, button, calls };
}
async function until(check: () => boolean) {
  for (let i = 0; i < 100 && !check(); i++) await Bun.sleep(5);
  expect(check()).toBe(true);
}

test("a single file opens on demand, calculates, saves profiles and reopens without extension APIs", async () => {
  const { w, root, field, button, calls } = setup("en_DK");
  try {
    w.eval(code);
    await until(() => !!field("Headquarters"));
    expect(root()?.querySelector("style")?.textContent).toContain(".calc-table");
    expect(root()?.querySelector("link, script")).toBeNull();
    expect(field("Headquarters").value).toBe("20");
    root()!.querySelector<HTMLButtonElement>('button[aria-label="Increase level · Headquarters"]')!.click();
    await until(() => field("Headquarters").value === "21");
    button("Units")!.click();
    await until(() => !!field("Spear fighter"));
    button("Bonuses")!.click();
    await until(() => !!field("Production · Wood"));
    button("Settings")!.click();
    await until(() => !!field("Profile name"));
    expect(root()?.querySelector("dialog")?.lang).toBe("en");
    expect(root()?.querySelector("[aria-label=Language]")).toBeNull();
    const input = field("Profile name");
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value")!.set!.call(input, "Village 1");
    input.dispatchEvent(new w.Event("input", { bubbles: true }) as unknown as Event);
    await until(() => !button("Save")!.disabled);
    button("Save")!.click();
    await until(() => !!button("Village 1"));
    await until(() => !!button("Duplicate"));
    button("Duplicate")!.click();
    await until(() => !!button("Village 1 (copy)"));
    button("Village 1")!.click();
    await until(() => !!button("Buildings"));
    button("Buildings")!.click();
    await until(() => field("Headquarters")?.value === "21");
    button("Close")!.click();
    await until(() => !root()?.querySelector("dialog")?.open);
    w.eval(code);
    await until(() => root()?.querySelector('[role=tab][aria-selected="true"]')?.textContent === "Village 1 (copy)");
    expect(w.document.querySelectorAll("#twr-calculator")).toHaveLength(1);
    expect(root()?.querySelector("dialog")?.open).toBe(true);
    expect(calls.sort()).toEqual(["/interface.php?func=get_building_info", "/interface.php?func=get_config", "/interface.php?func=get_unit_info", "api/unit_info"]);
  } finally { await w.happyDOM.close(); }
});

test("the UI stays English on other markets and respects blocked launch states", async () => {
  const { w, data, calls, field, root } = setup("ro_RO");
  try {
    w.document.documentElement.lang = "ro";
    w.localStorage.setItem("twr.calculator.language", "ro");
    data.player.sitter = 1;
    w.eval(code);
    expect(root()).toBeUndefined();
    data.player.sitter = 0;
    w.document.body.innerHTML = '<div id="bot_check"></div>';
    w.eval(code);
    expect(root()).toBeUndefined();
    expect(calls).toHaveLength(0);
    w.document.body.innerHTML = "";
    w.eval(code);
    await until(() => !!field("Headquarters"));
    expect(root()?.querySelector("dialog")?.lang).toBe("en");
  } finally { await w.happyDOM.close(); }
});

test("world limits, cumulative costs, locked recruitment and saved simulations", () => {
  const world: CalculatorWorld = { speed: 1, buildings: [{
    id: "main", min: 1, max: 30, base: { wood: 100, stone: 50, iron: 25 }, factors: { wood: 2, stone: 2, iron: 2 },
    pop: 1, popFactor: 1, pointFactor: 1.2,
  }], units: [{ id: "spear", pop: 1, carry: 25, seconds: 300, cost: prices.spear }] };
  const draft = { levels: { main: 2 }, units: { spear: 50 }, bonuses: { storageItem: 10 } };
  const encoded = exportProfile("Village", draft);
  const loaded = importProfile(encoded, world);
  expect(loaded.plan).toMatchObject(draft);
  expect(() => importProfile("Village,bad", world)).toThrow();
  const result = simulateVillage(world, loaded.plan);
  expect(result.lastCost.wood).toBe(200);
  expect(result.totalCost?.wood).toBe(300);
  expect(result.unitPop).toBe(0);
  expect(result.units[0].requires).toBeTruthy();
  expect(copyName("Village", [{ ...loaded, code: encoded, name: "Village (copy)" }])).toBe("Village (copy 2)");
});
