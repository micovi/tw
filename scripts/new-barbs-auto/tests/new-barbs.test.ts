import { expect,test } from "bun:test";
import { Window } from "happy-dom";
import { defaults, parseMap, planNew, playOrders } from "../planner";
import type { FarmData } from "../../demeter/planner";

const world="7,Home,500,500,9,1000,0\n101,Known,501,500,0,20,0\n102,Outgoing,502,500,0,50,0\n103,Player,500,501,8,50,0\n104,New,503,500,0,90,0\n105,New,504,500,0,100,0\n106,New,505,500,0,150,0";
const data:FarmData={sources:[{id:7,coord:"500|500",name:"Home",units:{light:4}}],targets:[{id:101,coord:"501|500",full:false,report:"green"}],
  templates:{a:{id:21,speed:10,units:{light:2}}}, arrivals:new Map([["502|500",[123]]]), now:0};
test("plan excludes known, outgoing, non-barbs, recorded and out-of-filter targets, respects troops",()=>{
  const map=parseMap(world);
  expect(planNew(data,map,7,9,defaults,{}).orders.map(o=>o.target.id)).toEqual([104,105]);
  expect(planNew(data,map,7,9,{...defaults,maxPoints:110}, {104:{state:"pending",at:0}}).orders.map(o=>o.target.id)).toEqual([105]);
  expect(planNew(data,map,7,9,{...defaults,minDistance:4,limit:1},{}).orders.map(o=>o.target.id)).toEqual([105]);
  expect(()=>parseMap("<html>login</html>")).toThrow();
  expect(()=>planNew(data,map,7,8,defaults,{})).toThrow();
  expect(()=>planNew(data,map,7,9,{...defaults,slot:"b"},{})).toThrow();
});
test("queue paces sends and aborts on uncertain response",async()=>{
  const orders=planNew(data,parseMap(world),7,9,defaults,{}).orders;
  let t=0;const times:number[]=[],confirmed:number[]=[],pending:number[]=[];
  const io={now:()=>t,sleep:async(ms:number)=>{t+=ms;},before:(o:typeof orders[number])=>{pending.push(o.target.id);},
    send:async()=>{times.push(t);t+=10;},confirmed:(o:typeof orders[number])=>{confirmed.push(o.target.id);}};
  expect(await playOrders(orders,new AbortController().signal,io)).toBe(2);
  expect(times).toEqual([0,400]);expect(confirmed).toEqual([104,105]);
  pending.length=0;confirmed.length=0;
  await expect(playOrders(orders,new AbortController().signal,{...io,send:async()=>{throw Error("uncertain");}})).rejects.toThrow("uncertain");
  expect(pending).toEqual([104]);expect(confirmed).toEqual([]);
  const stop=new AbortController(); pending.length=0;
  await expect(playOrders(orders,stop.signal,{...io,send:async()=>{stop.abort();}})).rejects.toThrow();
  expect(pending).toEqual([104]);
});

type Scenario = "success" | "unknown" | "rate" | "stop" | "changed" | "filter";
async function fixture(sitter:boolean,scenario:Scenario="success"){
  const unknown = scenario === "unknown";
  const limited = ["rate","changed","filter"].includes(scenario);
  let mapReads=0;
  const url="https://world.example/game.php?village=7&screen=am_farm"+(sitter?"&t=9":"");
  const game={player:{id:9,...(sitter?{sitter:13,name:"Harvest"}:{})},village:{id:7},market:"en",units:["light"],features:{Premium:{active:true},FarmAssistent:{active:true}}};
  const clock='<span id="serverTime">11:00:00</span><span id="serverDate">31/12/2026</span>';
  const header='<script>TribalWars.updateGameData('+JSON.stringify(game)+');</script>'+clock;
  const combined='<table id="combined_table"><tr><td class="quickedit-vn" data-id="7"><span class="quickedit-label">Hill (500|500)</span></td><td class="unit-item">4</td></tr></table>';
  const commands='<table id="commands_table"><tr><td><span class="quickedit-label">Village (502|500)</span></td><td></td><td>today at 11:30:00</td></tr></table>';
  const form='<form action="?action=edit_all"><table><tr><td><a class="farm_icon farm_icon_a"></a></td></tr><tr><td><input type="hidden" name="template[0][id]" value="21"><input type="number" name="light[0]" value="2"></td></tr></table></form>';
  const reports='<div id="am_widget_Farm">'+form+'<table id="plunder_list"><tr id="village_101"><td><img src="/graphic/dots/green.webp"><a href="?screen=report">(501|500)</a></td></tr><tr id="village_106"><td></td><td><a href="?screen=report">(505|500)</a></td></tr></table></div>';
  const w=new Window({url,settings:{disableCSSFileLoading:true,disableJavaScriptFileLoading:true}});
  const sent:number[][]=[],times:number[]=[];
  w.document.body.innerHTML=clock+reports;
  Object.assign(w,{
    game_data:game,Accountmanager:{farm:{templates:{t_21:{light:2}}},send_units_link:url+"&ajaxaction=farm"},
    Timing:{getElapsedTimeSinceLoad:()=>performance.now()},
    TribalWars:{post(path:string,_p:unknown,body:Record<string,number>,ok:(reply:unknown)=>void,fail:(reason:string)=>void){
      expect(new URL(path,url).searchParams.get("t")).toBe(sitter?"9":null);
      sent.push([body.source,body.target,body.template_id]);times.push(performance.now());
      if (limited && sent.length === 2) {
        setTimeout(()=>fail("No more than 5 attacks may be sent per second"),20);
      } else setTimeout(()=>ok(unknown && sent.length===1 ? {} : {success:true}),20);
    }},
    fetch:async(path:string|URL)=>{
      const u=new URL(path,url),q=u.searchParams;
      if(u.pathname==="/map/village.txt"){
        mapReads++;
        return new Response(scenario==="changed" && mapReads>=3 ? world.replace("504,500,0","504,500,13") : world);
      }
      if(q.has("func"))return new Response("<config><light><speed>10</speed></light></config>");
      expect(q.get("t")).toBe(sitter?"9":null);
      const body=q.get("mode")==="combined"?combined:q.get("mode")==="commands"?commands:reports;
      return new Response("<html><body>"+header+body+"</body></html>");
    }
  });
  Object.defineProperty(w.navigator,"locks",{value:{request:(_key:string,_opts:unknown,fn:Function)=>fn({})}});
  try{
    w.eval(await Bun.file("dist/new-barbs-auto.js").text());
    const panel=w.document.getElementById("micovi-new-barbs-auto")!.shadowRoot as unknown as ShadowRoot;
    const button=(name:string)=>[...panel.querySelectorAll("button")].find(b=>b.textContent===name)!;
    const status=()=>panel.querySelector('[role="status"]')?.textContent||"";
    const wait=async(fn:()=>unknown)=>{for(let i=0;i<500;i++){if(fn())return;await Bun.sleep(10);}throw Error("Timed out: "+status()+" "+panel.querySelector('[role="alert"]')?.textContent);};
    await wait(()=>button("Scan"));
    expect(button("Start").disabled).toBe(true);
    button("Scan").click();await wait(()=>button("Start")&&!button("Start").disabled);
    expect(sent).toHaveLength(0);
    expect(panel.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(status()).toStartWith("2 new targets"); // 106 is known from a report without a dot.
    if(sitter)expect(panel.textContent).toContain("Harvest");
    expect(panel.textContent).toContain("400 ms min.");
    button("Start").click();
    if(scenario==="stop"){
      await wait(()=>sent.length===1);
      button("Stop").click();
    }
    await wait(()=>!!button("Scan") && (button("Start")?.disabled === true || !!button("Continue") || !!button("Retry & continue")));
    const history=JSON.parse(w.localStorage.getItem("micovi.new-barbs.v1:world.example:9")!);
    if(limited){
      expect(sent).toEqual([[7,104,21],[7,105,21]]);
      expect(times[1]-times[0]).toBeGreaterThanOrEqual(399);
      expect(history["104"].state).toBe("confirmed");
      expect(history["105"]).toBeUndefined();
      expect(button("Retry & continue").disabled).toBe(false);
      expect(status()).toContain("1 confirmed · 1 left");
      expect(panel.querySelectorAll("tbody tr")).toHaveLength(1);
      if (scenario==="filter"){
        panel.querySelector<HTMLSelectElement>("select")!.value="b";
        panel.querySelector("select")!.dispatchEvent(new w.Event("change",{bubbles:true}) as unknown as Event);
        await wait(()=>button("Start")?.disabled);
        expect(button("Retry & continue")).toBeUndefined();
        expect(sent).toHaveLength(2);
        return;
      }
      button("Retry & continue").click();
      await wait(()=>!!button("Scan") && !!button("Start"));
      expect(mapReads).toBe(3);
      if(scenario==="changed"){
        expect(sent).toHaveLength(2);
        expect(status()).toContain("1 attack confirmed");
      }else{
        expect(sent).toEqual([[7,104,21],[7,105,21],[7,105,21]]);
        expect(status()).toContain("2 attacks confirmed");
        expect(JSON.parse(w.localStorage.getItem("micovi.new-barbs.v1:world.example:9")!)["105"].state).toBe("confirmed");
      }
    }else if(scenario==="stop"){
      expect(sent).toEqual([[7,104,21]]);
      expect(history["105"]).toBeUndefined();
      button("Continue").click();
      await wait(()=>status().includes("2 attacks confirmed"));
      expect(sent).toEqual([[7,104,21],[7,105,21]]);
    }else if(unknown){
      expect(sent).toEqual([[7,104,21]]);expect(history["104"].state).toBe("pending");expect(panel.querySelector('[role="alert"]')?.textContent).toContain("Unconfirmed");
      expect(button("Retry & continue")).toBeUndefined();
      button("Continue").click();
      await wait(()=>!!button("Scan") && !!button("Start"));
      expect(sent).toEqual([[7,104,21],[7,105,21]]);
      expect(JSON.parse(w.localStorage.getItem("micovi.new-barbs.v1:world.example:9")!)["104"].state).toBe("pending");
    }else{
      expect(sent).toEqual([[7,104,21],[7,105,21]]);expect(times[1]-times[0]).toBeGreaterThanOrEqual(399);
      expect(history["104"].state).toBe("confirmed");expect(status()).toContain("2 attacks confirmed");
    }
  }finally{await w.happyDOM.close();}
}
test("built UI — scan/preview/send",()=>fixture(false),12000);
test("built UI — verified sitter",()=>fixture(true),12000);
test("built UI — no retry on unknown outcome",()=>fixture(false,'unknown'),12000);
test("sitter retries only the refused order after a rate limit",()=>fixture(true,"rate"),12000);
test("continuing skips a target that changed ownership",()=>fixture(false,"changed"),12000);
test("stop waits for the current response and continue keeps the confirmed count",()=>fixture(false,"stop"),12000);
test("editing filters invalidates a paused batch",()=>fixture(false,"filter"),12000);
