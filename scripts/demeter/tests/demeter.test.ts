import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { defaults, plan, settings, type FarmData } from "../planner";
import { arrival } from "../readers";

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
async function fixture(scenario: "manual" | "cycle" | "check" | "unknown" | "locked" | "stop" | "engine" | "reserved" | "stale") {
  const w = new Window({url,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  const sent: number[][] = [];
  let reloads = 0, pending = false, overlap = false;
  const docs = () => Object.defineProperty(new w.DOMParser().parseFromString("<html><body>"+clock+reports(0)+"</body></html>","text/html"), "readyState", {value:"complete"});
  const worker = { closed:false, document:docs(), location:{href:url, reload(){ reloads++; worker.document = docs(); }} };
  const shared = {
    game_data:game, Accountmanager:{farm:{}, send_units_link:url+"&ajaxaction=farm"},
    Timing:{getElapsedTimeSinceLoad:()=>performance.now()},
    TribalWars:{post(path:string, _params:unknown, body:Record<string,number>, ok:Function) {
      if (!path.includes("village=51")) throw Error("Invalid origin");
      if (pending) overlap=true;
      pending = true;
      sent.push([body.source,body.target,body.template_id]);
      if (scenario === "check") worker.document.body.insertAdjacentHTML("beforeend",'<div id="bot_check"></div>');
      setTimeout(()=>{pending=false;ok(scenario === "unknown"?{}:{success:true});},20);
    }},
  };
  Object.assign(worker,shared);
  w.document.body.innerHTML=clock+reports(0);
  Object.assign(w,shared,{ open:()=>worker, fetch:async(path:string)=>{
    const query=new URL(path,url).searchParams;
    if (query.has("func")) return new Response("<config><light><speed>10</speed></light></config>");
    if (query.get("screen")==="groups") return Response.json({result:[{group_id:3,name:"East"}]});
    const body=query.get("mode")==="combined"?combined:query.get("mode")==="commands"?commands:
      reloads && scenario !== "stale"?'<div id="am_widget_Farm">'+form+'<table id="plunder_list"></table></div>':reports(Number(query.get("Farm_page")));
    return new Response("<html><body>"+header+body+"</body></html>");
  }});
  Object.defineProperty(w.navigator,"locks",{value:{request:(_key:string,_options:unknown,fn:Function)=>fn(scenario==="locked"?null:{})}});
  // Advance only the idle wait. Keep real network guard and send timings.
  const realNow=Date.now;
  let jumped = 0;
  const timeout=w.setTimeout.bind(w);
  Object.assign(w,{setTimeout:(fn:Function,ms:number,...args:any[])=>{
    if (ms===2000 && !reloads) { jumped+=610000; ms=1; }
    return timeout(fn as any,ms,...args);
  }});
  const mockDate = class extends Date { static now(){return realNow()+jumped;} };
  Object.assign(w,{Date:mockDate});
  try {
    if (scenario==="reserved") w.localStorage.setItem("twr.timed.reservations.v1","[51]");
    w.eval(code);
    const panel=w.document.getElementById("micovi-demeter")!.shadowRoot as unknown as ShadowRoot;
    const text=()=>panel.querySelector("section")?.textContent ?? "";
    const button=(name:string)=>[...panel.querySelectorAll("button")].find(b=>b.textContent===name)!;
    const wait=async(fn:()=>unknown)=>{
      for(let i=0;i<350;i++) { if(fn()) return; await Bun.sleep(10); }
      throw Error("Timed out. "+text().slice(-300));
    };
    await wait(()=>button("Preview plan")&&!button("Preview plan").disabled);
    expect(button("Start").disabled).toBe(true);
    expect(sent).toHaveLength(0);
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
    if(scenario==="cycle" || scenario==="stale"){
      await wait(()=>text().includes("No eligible targets"));
      expect(reloads).toBe(1);
      expect(sent).toEqual([[51,101,22],[51,102,21]]);
      expect(overlap).toBe(false);
      button("Stop").click();
      await wait(()=>button("Start"));
      expect(button("Start").disabled).toBe(true);
    } else if(scenario==="stop"){
      await wait(()=>sent.length===1);
      worker.document.querySelector("button")!.click();
      await wait(()=>button("Start"));
      expect(sent).toHaveLength(1);
      expect(reloads).toBe(0);
    } else {
      await wait(()=>panel.querySelector('[role="alert"]'));
      const expected = {check:"Game check", locked:"already running", engine:"TWR farming", reserved:"reserved", unknown:"Unconfirmed"};
      expect(text()).toContain(expected[scenario]);
      expect(sent).toHaveLength(scenario==="check" || scenario==="unknown" ? 1 : 0);
      expect(reloads).toBe(0);
    }
  } finally { await w.happyDOM.close(); }
}
for (const mode of ["manual","cycle","check","unknown","locked","stop","engine","reserved","stale"] as const) test("built Demeter · "+mode,()=>fixture(mode),8000);
