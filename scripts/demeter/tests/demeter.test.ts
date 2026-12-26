import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { defaults, eligible, plan, settings, type FarmData } from "../planner";
import { arrival, farms } from "../readers";

test("planning reserves troops, respects attack times and excludes losses", () => {
  const data: FarmData = {
    now: 0,
    sources: [1,2].map(id => ({ id, coord: id === 1 ? "501|500" : "499|500", name: String(id), units:{light:4} })),
    targets: ["green","yellow","red","red_blue","blue","green","new"].map((report,i) =>
      ({id:i+10, coord:"500|"+(500+i), report, full:i === 0})),
    templates:{a:{id:5, speed:10, units:{light:1}}, b:{id:6, speed:10, units:{light:3}}},
    arrivals:new Map([["500|504",[2480]]]),
  };
  expect(plan(data,defaults).map(o=>[o.target.id,o.slot])).toEqual([[10,"b"],[15,"a"]]);
  expect(plan(data,{...defaults, losses:true, template:"a", newBarbs:true}).map(o=>o.target.id)).toEqual([10,11,15,16]);
  expect(plan(data,{...defaults, distance:1})).toHaveLength(0);
  expect(data.sources[0].units.light).toBe(4);
  expect(settings('{"distance":-10,"interval":0,"losses":"false","template":"invalid"}')).toEqual(defaults);
  expect(settings("{")).toEqual(defaults);
});

test("reports without a dot stay listed but unplanned; unreadable rows are rejected",()=>{
  const w = new Window();
  const read = (dot: string, label = "(501|500)") => {
    w.document.body.innerHTML = '<table id="plunder_list"><tr id="village_101"><td>'+dot+'</td><td><a href="?screen=report">'+label+'</a></td></tr></table>';
    return farms(w.document as unknown as Document);
  };
  const [target] = read("");
  expect(target).toEqual({id:101,coord:"501|500",report:"unknown",full:false});
  expect(eligible(target.report,{...defaults,losses:true,newBarbs:true})).toBe(false);
  expect(()=>read('<img src="/graphic/dots/1.webp">')).toThrow("Cannot verify a farm report");
  expect(()=>read("","Village")).toThrow("Cannot verify a farm report");
});

test("command dates use server time across midnight and year boundaries",()=>{
  const now = Date.UTC(2026,11,31,23,59,59)/1000;
  expect(arrival("tomorrow at 00:00:01",now,{})).toBe(now+2);
  expect(arrival("on 01.01. at 00:00:01",now,{})).toBe(now+2);
  expect(arrival("today at 23:59:59",now,{})).toBe(now);
  expect(()=>arrival("?",now,{})).toThrow();
});

const code = await Bun.file("dist/demeter.js").text();
const url = "https://world.example/game.php?village=7&screen=am_farm";
const game = {player:{id:9},village:{id:7},market:"en",units:["light"],features:{Premium:{active:true},FarmAssistent:{active:true}}};
const clock = '<span id="serverTime">11:00:00</span><span id="serverDate">31/12/2026</span>';
const header = '<script>TribalWars.updateGameData('+JSON.stringify(game)+');</script>'+clock;
const combined = '<table id="combined_table"><tr><td class="quickedit-vn" data-id="51"><span class="quickedit-label" data-text="Hill">Hill (500|500)</span></td><td class="unit-item">5</td></tr></table>';
const commands = '<table id="commands_table"><tr><td><span class="quickedit-label">Village (503|500)</span></td><td></td><td>today at 11:30:00</td></tr></table>';
const form = '<form action="?action=edit_all"><table>'+["a","b"].map((slot,i)=>'<tr><td><a class="farm_icon farm_icon_'+slot+'"></a></td></tr><tr><td><input type="hidden" name="template['+i+'][id]" value="'+(21+i)+'"><input type="number" name="light['+i+']" value="'+(i+1)+'"></td></tr>').join("")+'</table></form>';
function reports(n: number) {
  return '<div id="am_widget_Farm">'+form+'<table id="plunder_list">'+[n+1,3].map(x =>
    '<tr id="village_'+(100+x)+'"><td><img src="/graphic/dots/green.webp"><a href="?screen=report">('+(500+x)+'|500)</a>'+
    (x===1?'<img src="/max_loot/1.webp">':'')+'</td></tr>').join("")+
    '</table><div id="plunder_list_nav"><a class="paged-nav-item" href="?Farm_page=1">[2]</a></div></div>';
}
async function fixture(scenario: "manual" | "cycle" | "check" | "unknown" | "locked" | "stop" | "engine" | "reserved" | "stale" | "sitter" | "wrongAccount" | "wrongLink" | "retry") {
  const delegated = ["sitter","wrongAccount","wrongLink"].includes(scenario);
  const page = delegated ? url + "&t=9" : url;
  const account = delegated ? {...game,player:{id:9,sitter:13,name:"Harvest"}} : game;
  const responseHeader = scenario === "wrongAccount" ? header : header.replace(JSON.stringify(game),JSON.stringify(account));
  const w = new Window({url:page,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  const sent: number[][] = [];
  let loads = 0, pending = false, overlap = false, popups = 0;
  const shared = {
    game_data:account, Accountmanager:{farm:{}, send_units_link:(scenario === "wrongLink" ? url : page)+"&ajaxaction=farm"},
    Timing:{getElapsedTimeSinceLoad:()=>performance.now()},
    TribalWars:{post(path:string, _params:unknown, body:Record<string,number>, ok:Function) {
      if ((new URL(path,page).searchParams.get("t") === "9") !== delegated || !path.includes("village=51")) throw Error("Invalid origin");
      if (pending) overlap=true;
      pending = true;
      sent.push([body.source,body.target,body.template_id]);
      if (scenario === "check") w.document.body.insertAdjacentHTML("beforeend",'<div id="bot_check"></div>');
      setTimeout(()=>{pending=false;ok(scenario === "unknown"?{}:{success:true});},20);
    }},
  };
  w.document.body.innerHTML=clock+reports(0);
  Object.assign(w,shared,{ open:()=>{ popups++; throw Error("Unexpected popup"); }, fetch:async(path:string)=>{
    const query=new URL(path,url).searchParams;
    if (query.has("func")) { loads++; return new Response("<config><light><speed>10</speed></light></config>"); }
    if (query.get("t") !== (delegated ? "9" : null)) throw Error("Wrong account on read");
    if (query.get("screen")==="groups") return Response.json({result:[{group_id:3,name:"East"}]});
    const body=query.get("mode")==="combined"?combined:query.get("mode")==="commands"?commands:
      loads > 1 && scenario !== "stale"?'<div id="am_widget_Farm">'+form+'<table id="plunder_list"></table></div>':reports(Number(query.get("Farm_page")));
    return new Response("<html><body>"+responseHeader+body+"</body></html>");
  }});
  Object.defineProperty(w.navigator,"locks",{value:{request:(_key:string,_options:unknown,fn:Function)=>fn(scenario==="locked"?null:{})}});
  // Advance only the idle wait. Keep real network guard and send timings.
  const realNow=Date.now;
  let jumped = 0;
  const timeout=w.setTimeout.bind(w);
  Object.assign(w,{setTimeout:(fn:Function,ms:number,...args:any[])=>{
    if (ms===2000 && !jumped) { jumped+=610000; ms=1; }
    return timeout(fn as any,ms,...args);
  }});
  const mockDate = class extends Date { static now(){return realNow()+jumped;} };
  Object.assign(w,{Date:mockDate});
  try {
    if (scenario==="reserved") w.localStorage.setItem("twr.timed.reservations.v1","[51]");
    if (scenario==="retry") w.document.body.insertAdjacentHTML("beforeend",'<div class="farmGodContent"></div>');
    w.localStorage.setItem("micovi.demeter.v1:world.example:9", '{"distance":24}');
    w.eval(code);
    const panel=w.document.getElementById("micovi-demeter")!.shadowRoot as unknown as ShadowRoot;
    const text=()=>panel.querySelector("section")?.textContent ?? "";
    const button=(name:string)=>[...panel.querySelectorAll("button")].find(b=>b.textContent===name)!;
    const wait=async(fn:()=>unknown)=>{
      for(let i=0;i<350;i++) { if(fn()) return; await Bun.sleep(10); }
      throw Error("Timed out. "+text().slice(-300));
    };
    if (scenario==="retry") {
      await wait(()=>button("Retry"));
      expect(text()).toContain("FarmGod");
      w.document.querySelector(".farmGodContent")!.remove();
      button("Retry").click();
    }
    await wait(()=>button("Preview plan")&&!button("Preview plan").disabled);
    expect(button("Start").disabled).toBe(true);
    expect(sent).toHaveLength(0);
    expect(panel.querySelector<HTMLInputElement>('[aria-label="Distance"]')!.value).toBe(delegated?"25":"24");
    if (delegated) expect(text()).toContain("Harvest");
    if(scenario==="retry") return;
    if(scenario==="manual"){
      button("Preview plan").click();
      await wait(()=>button("Send B"));
      expect(button("Send A")).toBeTruthy();
      expect(sent).toHaveLength(0);
      button("Send B").click();
      await wait(()=>text().includes("1 left"));
      expect(sent).toEqual([[51,101,22]]);
      return;
    }
    panel.querySelector<HTMLInputElement>(".launch input")!.click();
    await wait(()=>!button("Start").disabled);
    if (scenario==="engine") w.localStorage.setItem("twr.engineFarm","1");
    button("Start").click();
    if(scenario==="cycle" || scenario==="stale" || scenario==="sitter"){
      await wait(()=>text().includes("No eligible targets"));
      expect(loads).toBe(2);
      expect(text()).toContain("Round 2");
      expect(sent).toEqual([[51,101,22],[51,102,21]]);
      expect(overlap).toBe(false);
      button("Stop").click();
      await wait(()=>button("Start"));
      expect(button("Start").disabled).toBe(true);
    } else if(scenario==="stop"){
      await wait(()=>sent.length===1);
      button("Stop").click();
      await wait(()=>button("Start"));
      expect(sent).toHaveLength(1);
      expect(loads).toBeLessThanOrEqual(1);
    } else {
      await wait(()=>panel.querySelector('[role="alert"]'));
      const expected = {wrongAccount:"Account or village changed", wrongLink:"Invalid Loot Assistant action", check:"Game check", locked:"already running", engine:"TWR farming", reserved:"reserved", unknown:"Unconfirmed"};
      expect(text()).toContain(expected[scenario]);
      expect(sent).toHaveLength(scenario==="check" || scenario==="unknown" ? 1 : 0);
      expect(loads).toBeLessThanOrEqual(1);
    }
  } finally { await w.happyDOM.close(); expect(popups).toBe(0); }
}
for (const mode of ["manual","cycle","check","unknown","locked","stop","engine","reserved","stale","sitter","wrongAccount","wrongLink","retry"] as const) test("built Demeter · "+mode,()=>fixture(mode),8000);

test("launch explains a missing assistant, game check or invalid sitter without any requests", async () => {
  for (const [suffix,body,expected] of [
    ["","<div></div>","Open Loot Assistant"],
    ["",reports(0)+"<div id=bot_check></div>","Game check"],
    ["&t=9",reports(0),"Cannot verify"],
    ["&t=9&t=9",reports(0),"Cannot verify"],
  ]) {
    const w = new Window({url:url+suffix});
    let reads=0;
    try {
      w.document.body.innerHTML=body;
      Object.assign(w,{game_data:game,fetch:()=>{reads++; throw Error("Unexpected request");}});
      w.eval(code);
      expect(w.document.getElementById("micovi-demeter-error")?.textContent).toContain(expected);
      expect(w.document.getElementById("micovi-demeter")).toBeNull();
      expect(reads).toBe(0);
    } finally { await w.happyDOM.close(); }
  }
});
