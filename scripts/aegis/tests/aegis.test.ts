import { expect,test } from "bun:test";
import { Window } from "happy-dom";
import { parse } from "../game";
import { split,time } from "../board";
import { connect,endpoint,seal,unseal } from "../room";

const clock = '<span id="serverTime">08:57:02</span><span id="serverDate">29/12/2026</span>';
const village = '<table id="commands_incomings">'+[163,363,563].map(ms=>
  '<tr class="command-row"><td><span data-command-id="'+ms+'" data-command-type="attack"></span>'+
  '<span class="quickedit-label">Spy | player Example | return Dec 29, 10:57:10 | origin Hill (120|231) K21</span></td>'+
  '<td>today at 09:56:48:<span class="small">'+ms+'</span></td><td>0:59:46</td></tr>').join("")+'</table>';
const row = (id:number,type="attack")=>'<tr><td><span data-command-id="'+id+'" data-command-type="'+type+'"></span>'+
  '<span class="quickedit-label">Noble | private note</span></td><td>Gate (321|400) K43</td><td>Hill (120|231) K21</td>'+
  '<td>Example</td><td>2.3</td><td>tomorrow at 01:02:03:<span>0'+id+'</span></td><td>16:05:01</td></tr>';
const table = (id:number)=>'<table id="incomings_table">'+row(id)+row(83,"support")+'</table>';
const data = {player:{id:5,ally:"44",sitter:"0",name:"Test defender",incomings:"2"},village:{id:7,coord:"321|400"}};
test("Village arrivals use the arrival cell, preserve same-second waves and distinguish unknown precision", async()=>{
  const w = new Window();
  w.document.body.innerHTML = clock+village;
  const hits = [...parse(w.document as unknown as Document,"321|400").values()];
  expect(hits.map(h=>time(h.at))).toEqual(["09:56:48:163","09:56:48:363","09:56:48:563"]);
  expect(hits[0]).toMatchObject({unit:"Spy",attacker:"Example",from:"120|231",to:"321|400"});
  expect(split(hits[0],hits[1])).toEqual({gap:200,mid:"09:56:48:263"});
  expect(split(hits[1],hits[2])?.mid).toBe("09:56:48:463");
  expect(split(hits[0],{...hits[1],precise:false})).toBeNull();
  expect(split(hits[0],{...hits[1],to:"320|400"})).toBeNull();
  expect(split(hits[0],hits[0])?.mid).toBeNull();
  await w.happyDOM.close();
});
test("Invites bind the world and tribe, encrypted reports reject alterations",async()=>{
  const r = await connect("one:4");
  const other = await connect("one:4",r.code);
  await expect(connect("one:5",r.code)).rejects.toThrow();
  await expect(connect("two:4",r.code)).rejects.toThrow();
  const report = {owner:"101",player:"Test defender",hits:[],scope:"All"};
  const first = await seal(r,report);
  expect(await seal(r,report)).not.toBe(first);
  expect(await unseal(other,first)).toEqual(report);
  await expect(unseal(other,(first[0]==="A"?"B":"A")+first.slice(1))).rejects.toThrow();
});
const code = await Bun.file("dist/aegis.js").text();
const wait = async (condition:()=>unknown)=>{
  for (let i=0;i<100;i++){ if (condition()) return; await Bun.sleep(10); }
  throw Error("Timed out waiting for Aegis.");
};
for(const mode of ["village","overview","filter","partial","captcha","sitter","changed","empty"]){
  test("Built script · "+mode,async()=>{
    const active = structuredClone(data);
    if (mode==="sitter") active.player.sitter="32";
    const url = "https://world.example/game.php?village=7&screen="+(mode==="village"?"overview":"overview_villages&mode=incomings")+
      (mode==="sitter"?"&t=5":"");
    const w = new Window({url});
    try {
      w.document.body.innerHTML = clock+'<div id="content_value">'+(mode==="village"?village:table(45))+'</div>';
      Object.defineProperty(w,"crypto",{value:crypto});
      const actions:string[] = [];
      const pages:string[] = [];
      const requests:RequestInit[] = [];
      let blob = "";
      Object.assign(w,{game_data:active,fetch:async(href:string,opts:RequestInit)=>{
        if (href===endpoint) {
          const message = JSON.parse(String(opts.body));
          actions.push(message.action);
          requests.push(opts);
          if (message.action==="put") blob=message.blob;
          if (message.action==="remove") blob="";
          return Response.json({now:Date.now(),items:blob?[{updated:Date.now(),blob}]:[]});
        }
        pages.push(href);
        const page = new URL(href).searchParams.get("page");
        const response = structuredClone(active);
        if(mode==="changed") response.player.ally="50";
        if(mode==="empty") response.player.incomings="0";
        return new Response('<script>TribalWars.updateGameData('+JSON.stringify(response)+');</script>'+clock+
          (mode==="filter"?'<input name="filters[target_name]" value="x">':"")+
          (mode==="captcha"?'<div id="bot_check"></div>':"")+
          (mode==="empty"?'<a href="?mode=incomings">Incoming</a>':table(page==="0" || mode==="partial"?45:46)+
            '<a class="paged-nav-item" href="?mode=incomings&page=1">[2]</a>'));
      }});
      w.eval(code);
      const root=()=>w.document.querySelector("#micovi-aegis")?.shadowRoot;
      const button=(name:string)=>Array.from(root()?.querySelectorAll("button")||[]).find(b=>b.textContent===name && !b.disabled);
      await wait(()=>button("Create room"));
      expect(actions).toEqual([]);
      button("Create room")!.click();
      await wait(()=>button("Share my attacks"));
      expect(actions).toEqual(["read"]);
      const invite = (root()!.querySelector(".invite input") as unknown as HTMLInputElement).value;
      expect((root()!.querySelector("input[type=checkbox]") as unknown as HTMLInputElement).checked).toBe(false);
      if (mode!=="village" && mode!=="empty") (root()!.querySelector("input[type=checkbox]") as unknown as HTMLInputElement).click();
      const stop = mode==="village" || mode==="empty" ? "Remove my report" : "Stop sharing";
      button(mode==="village"?"Share village once":"Share my attacks")!.click();
      if(["filter","partial","captcha","changed"].includes(mode)) {
        await wait(()=>root()?.querySelector("[role=alert]"));
        expect(actions).toEqual(["read"]);
        return;
      }
      await wait(()=>button(stop) || root()?.querySelector("[role=alert]"));
      expect(root()?.querySelector("[role=alert]")?.textContent).toBeUndefined();
      expect(actions).toEqual(["read","put"]);
      expect(pages.length).toBe(mode==="village"?0:mode==="empty"?1:2);
      if(mode==="sitter") expect(pages.every(u=>new URL(u).searchParams.get("t")==="5")).toBe(true);
      for(const request of requests) {
        expect(request.credentials).toBe("omit");
        expect(request.referrerPolicy).toBe("no-referrer");
        expect(String(request.body)).not.toContain(invite);
        expect(String(request.body)).not.toContain("Test defender");
      }
      const report=await unseal(await connect("world.example:44",invite),blob);
      expect(report.hits.length).toBe(mode==="village"?3:mode==="empty"?0:2);
      if(pages.length===2) expect(report.hits[0].at).toEqual(Date.UTC(2026,11,30,1,2,3,45));
      expect(JSON.stringify(report)).not.toContain("private note");
      button(stop)!.click();
      await wait(()=>actions.includes("remove"));
      expect(blob).toBe("");
      await wait(()=>button("Leave"));
      button("Leave")!.click();
      await wait(()=>button("Create room"));
      expect(w.localStorage.length).toBe(0);
    } finally {await w.happyDOM.close();}
  });
}
