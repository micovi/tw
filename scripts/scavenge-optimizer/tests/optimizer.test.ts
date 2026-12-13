import { test, expect } from "bun:test";
import { Window } from "happy-dom";
import { optimizeScavenge, type Troop } from "../optimizer";
import { options } from "./fixtures";
const slots = Object.values(options()).map(o => ({ id:o.base.id, lootFactor:o.base.loot_factor, duration:o.calcDurationSeconds }));
const spear = { id:"spear", count:850, pop:1, carry:25 };

test("respects minimum population and ignores disabled options", () => {
  expect(optimizeScavenge([], slots, 10)).toEqual([]);
  expect(optimizeScavenge([spear], [], 10)).toEqual([]);
  expect(optimizeScavenge([{...spear, count:9}], slots, 10)).toEqual([]);
  const small = optimizeScavenge([{...spear, count:10}], slots.slice(0,3), 10);
  expect(small).toHaveLength(1);
  expect(small[0]).toMatchObject({id:3, loot:125, capacity:250});
  expect(optimizeScavenge([{id:"light", count:3, pop:4, carry:80}], slots, 10)).toHaveLength(1);
});

test("assigns every troop once and matches the duration for each free option", () => {
  for (const count of [1,8,17,50,201,800,4000]) {
    const units: Troop[] = [{...spear,count}, { id:"light", count:13, pop:4, carry:80 }];
    const plan = optimizeScavenge(units, slots, 10);
    for (const u of units) expect(plan.reduce((n,p) => n + p.units[u.id],0)).toBe(u.count);
    for (const p of plan) {
      expect(p.units.spear + 4*p.units.light).toBeGreaterThanOrEqual(10);
      expect(Object.values(p.units).every(n => Number.isInteger(n) && n >= 0)).toBe(true);
      expect(p.seconds).toBe(slots[p.id-1].duration(p.capacity));
    }
    const cap = count*25 + 13*80;
    expect(plan.reduce((n,p)=>n+p.loot/p.seconds,0)).toBeGreaterThanOrEqual(Math.round(cap*.75)/slots[3].duration(cap));
  }
});

const source = await Bun.file("dist/scavenge-optimizer.js").text();
async function until(fn: () => boolean) {
  for (let i=0; i<100 && !fn(); i++) await Bun.sleep(5);
  expect(fn()).toBe(true);
}

test("bundle reads one village, respects reserves and option states and never writes to the game", async () => {
  const w = new Window({url:"https://world.example/game.php?screen=place&mode=scavenge"});
  try {
    let calls = 0;
    const native = options();
    native[1].isLocked = () => true;
    native[2].isUnlocking = () => true;
    native[3].hasActiveSquad = () => true;
    Object.assign(w, {game_data:{player:{id:5},village:{id:1}},
      ScavengeScreen:{village:{options:native, unit_carry_factor:1.2}},
      fetch: () => { calls++; throw Error("No requests expected"); }});
    const doc = w.document as unknown as Document;
    const root = () => doc.getElementById("tw-scavenge-optimizer")!.shadowRoot!;
    w.eval(source);
    await until(()=>!!root().querySelector('[role=alert]'));
    await until(()=>!!root().querySelector("dialog")?.open);
    const table = doc.createElement("table");
    table.className="candidate-squad-widget";
    table.innerHTML='<tr><td><input class="unitsInput" name="spear" value="3"><a class="units-entry-all">(1.000)</a></td></tr>';
    doc.body.append(table);
    const before = table.innerHTML;
    w.eval(source);
    const input = () => root().querySelector<HTMLInputElement>('[aria-label="Spear fighter reserve"]')!;
    await until(()=>!!input());
    expect(root().querySelectorAll('thead input:disabled')).toHaveLength(3);
    expect(root().querySelector("tbody td:last-child")?.textContent).toBe("1,000");
    expect(root().querySelector(".summary")?.textContent).toContain("22,500");
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value")!.set!.call(input(),"995");
    input().dispatchEvent(new w.Event("input",{bubbles:true}) as unknown as Event);
    await until(()=>!!root().querySelector('[role=status]')?.textContent?.includes("population"));
    root().querySelector<HTMLInputElement>('thead input[aria-label="Option IV"]')!.click();
    await until(()=>!!root().querySelector('[role=status]')?.textContent?.includes("Select"));
    expect(doc.querySelectorAll("#tw-scavenge-optimizer")).toHaveLength(1);
    expect(table.innerHTML).toBe(before);
    expect(calls).toBe(0);
  } finally { await w.happyDOM.close(); }
});
