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

test("bundle reads one village, respects reserves and option states and leaves the form unchanged without Fill", async () => {
  const w = new Window({url:"https://world.example/game.php?screen=place&mode=scavenge"});
  try {
    let calls = 0;
    const timers = new Map<number, () => void>();
    let token = 0;
    Object.assign(w, {
      setInterval(fn: () => void, ms: number) {
        expect(ms).toBe(1000);
        timers.set(++token, fn);
        return token;
      },
      clearInterval(id: number) { timers.delete(id); },
    });
    function tick() {
      expect(timers.size).toBe(1);
      [...timers.values()][0]();
    }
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
    expect(root().querySelector("dialog")).toBeNull();
    const table = doc.createElement("table");
    table.className="candidate-squad-widget";
    table.innerHTML='<tr><td><input class="unitsInput" name="spear" value="3"><a class="units-entry-all">(1.000)</a></td></tr>';
    const form = doc.createElement("form");
    const optionsRow = doc.createElement("div");
    optionsRow.innerHTML = [4,3,2,1].map(id => '<div class="scavenge-option" data-option-id="'+id+'"><button type="submit">Send</button></div>').join("");
    const troops = doc.createElement("div");
    troops.append(table);
    form.append(troops, optionsRow);
    form.onsubmit = () => { calls++; return false; };
    doc.body.append(form);
    const before = table.innerHTML;
    tick();
    const input = () => root().querySelector<HTMLInputElement>('[aria-label="Spear fighter reserve"]')!;
    await until(()=>!!input());
    const host = doc.getElementById("tw-scavenge-optimizer")!;
    expect(host.previousElementSibling === troops).toBe(true);
    expect(host.nextElementSibling === optionsRow).toBe(true);
    expect(optionsRow.children).toHaveLength(4);
    const recommendation = (i: number) => optionsRow.querySelector('[data-option-id="'+i+'"] [data-tw-recommendation]')!.shadowRoot!;
    expect(recommendation(1).querySelector("input")?.disabled).toBe(true);
    expect(recommendation(2).querySelector("label")?.textContent).toContain("Unlocking");
    expect(recommendation(3).querySelector("label")?.textContent).toContain("Away");
    expect(recommendation(4).querySelector(".troops dd")?.textContent).toBe("1,000");
    expect(root().textContent).not.toContain("Refresh");
    optionsRow.querySelector("[data-tw-recommendation]")!.remove();
    tick();
    await until(()=>optionsRow.querySelectorAll("[data-tw-recommendation]").length === 4);
    expect(root().getElementById("reserves")!.hidden).toBe(true);
    root().querySelector<HTMLButtonElement>("[aria-controls=reserves]")!.click();
    await until(()=>!root().getElementById("reserves")!.hidden);
    expect(root().querySelector(".summary")?.textContent).toContain("22,500");
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value")!.set!.call(input(),"995");
    input().dispatchEvent(new w.Event("input",{bubbles:true}) as unknown as Event);
    await until(()=>!!root().querySelector('[role=status]')?.textContent?.includes("population"));
    const home = table.querySelector("a")!;
    home.textContent = "(1.100)";
    tick();
    await until(()=>recommendation(4).querySelector(".troops dd")?.textContent === "105");
    expect(input().value).toBe("995");
    const goals = root().querySelectorAll<HTMLButtonElement>(".scav-goal button");
    expect(goals[0].getAttribute("aria-pressed")).toBe("true");
    goals[1].click();
    await until(()=>goals[1].getAttribute("aria-pressed")==="true");
    expect(input().value).toBe("995");
    expect(table.querySelector("input")!.value).toBe("3");
    native[4].hasActiveSquad = () => true;
    tick();
    await until(()=>!!recommendation(4).querySelector("input")?.disabled);
    native[4].hasActiveSquad = () => false;
    home.textContent = "(1.000)";
    tick();
    await until(()=>!!root().querySelector('[role=status]')?.textContent?.includes("population"));
    root().querySelector<HTMLButtonElement>('[aria-label="Close"]')!.click();
    await until(()=>!!root().querySelector("section")!.hidden);
    expect(optionsRow.querySelector("[data-tw-recommendation]")).toBeNull();
    expect(timers.size).toBe(0);
    w.eval(source);
    await until(()=>!root().querySelector("section")!.hidden);
    expect(input().value).toBe("995");
    expect(timers.size).toBe(1);
    expect(optionsRow.querySelectorAll("[data-tw-recommendation]")).toHaveLength(4);
    recommendation(4).querySelector<HTMLInputElement>("input")!.click();
    await until(()=>!!root().querySelector('[role=status]')?.textContent?.includes("Select"));
    expect(doc.querySelectorAll("#tw-scavenge-optimizer")).toHaveLength(1);
    expect(table.innerHTML).toBe(before);
    expect(calls).toBe(0);
  } finally { await w.happyDOM.close(); }
});

test("Fill replaces the candidate for the chosen option only on click and never submits", async () => {
  const w = new Window({url:"https://world.example/game.php?screen=place&mode=scavenge"});
  try {
    let calls = 0;
    const native = options();
    native[2].isLocked = () => true;
    native[3].isUnlocking = () => true;
    const doc = w.document as unknown as Document;
    Object.assign(w, {game_data:{player:{id:5},village:{id:1}},ScavengeScreen:{village:{options:native}},
      fetch: () => { calls++; throw Error("No requests expected"); }});
    doc.body.innerHTML = '<form><table class="candidate-squad-widget"><tr>' +
      ["knight","axe","light"].map((id,i)=>'<td><input class="unitsInput" name="'+id+'" value="1"><a class="units-entry-all">('+[1,368,101][i]+')</a></td>').join("") +
      '</tr></table><div>' + [4,3,2,1].map(id=>'<div class="scavenge-option" data-option-id="'+id+'"><button type="submit">Start</button></div>').join("") +
      '</div></form><input class="unitsInput" name="axe" value="77">';
    doc.querySelector("form")!.onsubmit = () => { calls++; return false; };
    doc.querySelectorAll("button").forEach(b=>b.onclick=()=>{ calls++; });
    const field = (id: string) => doc.querySelector<HTMLInputElement>("table [name="+id+"]")!;
    const card = (id: number) => doc.querySelector('[data-tw-recommendation="'+id+'"]')?.shadowRoot;
    const fill = (id: number) => card(id)?.querySelector<HTMLButtonElement>(".fill");
    let edits = 0;
    field("axe").addEventListener("input",()=>edits++);
    w.eval(source);
    await until(()=>!!fill(1));
    expect(fill(2)).toBeNull();
    expect(fill(3)).toBeNull();
    expect(edits).toBe(0);
    expect(field("axe").value).toBe("1");
    native[1].hasActiveSquad = () => true;
    fill(1)!.click();
    expect(edits).toBe(0);
    native[1].hasActiveSquad = () => false;
    field("light").readOnly = true;
    fill(4)!.click();
    expect(edits).toBe(0);
    field("light").readOnly = false;
    for (const id of [1,4]) {
      const expected = [...card(id)!.querySelectorAll(".troops dd")].map(el=>el.textContent === "—" ? "0" : el.textContent);
      fill(id)!.click();
      await until(()=>!!fill(id)?.textContent?.includes("Filled"));
      expect([field("axe").value,field("light").value]).toEqual(expected);
      expect(field("knight").value).toBe("0");
    }
    expect(fill(1)?.textContent).toBe("Fill");
    expect(edits).toBe(2);
    expect(doc.querySelector<HTMLInputElement>("body > input")?.value).toBe("77");
    expect(calls).toBe(0);
  } finally { await w.happyDOM.close(); }
});

test("Fill survives native redraws after each unit and verifies the displayed capacity", async () => {
  const w = new Window({url:"https://world.example/game.php?screen=place&mode=scavenge"});
  try {
    const doc = w.document as unknown as Document;
    const native = options();
    Object.assign(w, {game_data:{player:{id:5},village:{id:1}},ScavengeScreen:{village:{options:native}}});
    const names = ["spear", "axe", "light", "knight"];
    const counts: Record<string,number> = {spear:0, axe:0, light:0, knight:0};
    doc.body.innerHTML = '<table class="candidate-squad-widget vis"><tr>' +
      names.map((name,i)=>'<td><input class="unitsInput input-nicer" name="'+name+'"><a class="units-entry-all">('+[0,650,250,1][i]+')</a></td>').join("") +
      '<td class="carry-max">0</td></tr></table><div>' +
      [1,2,3,4].map(id=>'<div class="scavenge-option" data-option-id="'+id+'"><a class="free_send_button">Start</a></div>').join("") +
      '</div>';
    const widget = doc.querySelector("table")!;
    const carry = widget.querySelector(".carry-max")!;
    let sends = 0, reject = false;
    doc.querySelectorAll(".free_send_button").forEach(button=>button.addEventListener("click",()=>sends++));
    const fields = () => [...widget.querySelectorAll<HTMLInputElement>("input")];
    const render = () => {
      for (const field of fields()) field.value = String(counts[field.name] || "");
      const capacity = counts.axe * 10 + counts.light * 80;
      carry.textContent = reject ? "0" : capacity.toLocaleString("de-DE");
    };
    widget.addEventListener("keyup", event => {
      const field = event.target as HTMLInputElement;
      counts[field.name] = Number(field.value);
      render();
    });
    w.eval(source);
    const card = (id: number) => doc.querySelector('[data-tw-recommendation="'+id+'"]')?.shadowRoot;
    const button = (id: number) => card(id)?.querySelector<HTMLButtonElement>(".fill");
    await until(()=>!!button(1));
    for (const id of [1, 2]) {
      const expected = [...card(id)!.querySelectorAll(".troops dd")].map(el=>Number(el.textContent) || 0);
      button(id)!.click();
      await until(()=>!!button(id)?.textContent?.includes("Filled"));
      expect([counts.axe, counts.light]).toEqual(expected);
      expect(Number(carry.textContent!.replace(/\D/g,""))).toBe(expected[0]*10 + expected[1]*80);
    }
    reject = true;
    button(1)!.click();
    await until(()=>!!card(1)?.querySelector('[role=alert]'));
    expect(button(1)?.textContent).not.toContain("Filled");
    expect(sends).toBe(0);
  } finally { await w.happyDOM.close(); }
});

test("both goals use the same army and respect the minimum for equal trips", () => {
  const army = [{id:"axe",count:368,carry:10,pop:1},{id:"light",count:101,carry:80,pop:4}];
  const two = [0.1,0.25].map((lootFactor,i) => ({id:i+1,lootFactor,
    duration:(cap:number) => Math.round(1800 + (100 * (cap * lootFactor) ** 2) ** 0.45)}));
  const hourly = optimizeScavenge(army, two, 10, "hourly");
  const equal = optimizeScavenge(army, two, 10, "equal");
  expect(equal.map(s=>s.seconds)).toEqual([5203,5203]);
  expect(equal.map(s=>s.loot)).toEqual([840,840]);
  expect(Math.round(hourly.reduce((n,s)=>n+3600*s.loot/s.seconds,0))).toBe(1208);
  for (const plan of [hourly,equal]) {
    for (const unit of army) expect(plan.reduce((n,s)=>n+s.units[unit.id],0)).toBe(unit.count);
  }
  expect(optimizeScavenge([{...army[0],count:19}], two, 10, "equal").map(s=>s.id)).toEqual([2]);
  expect(optimizeScavenge([{...army[0],count:20}], two, 10, "equal").map(s=>s.units.axe)).toEqual([10,10]);
  expect(optimizeScavenge([{...army[0],count:9}], two, 10, "equal")).toEqual([]);
});
