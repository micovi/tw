import { useEffect, useRef, useState } from "react";
import { openPanel } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { NumberSetting } from "../../shared/number-setting";
import { verifyPage, delegated } from "../demeter/game";
import { check, controller, exclusive, preview, run, scope, type Scan } from "./game";
import { defaults, validate, type Settings, type NewOrder } from "./planner";

const host="micovi-new-barbs-auto", settingsKey="micovi.new-barbs.settings:"+scope;
function stored():Settings {
  try {
    const value={...defaults,...JSON.parse(localStorage.getItem(settingsKey)||"{}")};
    validate(value); return value;
  } catch { return {...defaults}; }
}
function App(){
  const [opts,setOpts]=useState(stored), [mode,setMode]=useState<"idle"|"scan"|"send">("idle");
  const [status,setStatus]=useState("Choose filters, then scan."), [error,setError]=useState("");
  const [rows,setRows]=useState<NewOrder[]>([]), [ready,setReady]=useState(false), [confirmed,setConfirmed]=useState(0);
  const saved=useRef<Scan|null>(null), active=useRef<AbortController|null>(null);
  const busy=mode!=="idle";
  useEffect(()=>{
    const stop=()=>active.current?.abort();
    window.addEventListener("pagehide",stop); return ()=>{window.removeEventListener("pagehide",stop);stop();};
  },[]);
  function change(patch:Partial<Settings>){
    if(active.current)return;
    const value={...opts,...patch};setOpts(value);setReady(false);saved.current=null;setRows([]);setError("");setStatus("Filters changed. Scan again.");
    try{localStorage.setItem(settingsKey,JSON.stringify(value));}catch{/* settings are optional */}
  }
  async function action(which:"scan"|"send"){
    if(active.current||which==="send"&&!saved.current)return;
    const job=new AbortController();active.current=job;setMode(which);setError("");setConfirmed(0);setReady(false);
    try {
      check();validate(opts);
      await exclusive(async()=>{
        if(which==="scan"){
          saved.current=null;setRows([]);setStatus("Reading world map, Loot Assistant and outgoing attacks…");
          const result=await preview(opts,job.signal);saved.current=result;setRows(result.orders);setReady(result.orders.length>0);
          setStatus(result.found+" new targets · "+result.capacity+" attacks with home troops · "+result.orders.length+" queued");
        }else{
          const scan=saved.current!;saved.current=null;
          const count=await run(scan,opts,job.signal,(message,n,orders)=>{setStatus(message);setConfirmed(n);setRows(orders);});
          setStatus(count+" attacks confirmed. Scan again to start another session.");
        }
      });
    }catch(e){
      saved.current=null;
      setStatus(job.signal.aborted?"Stopped. Confirmed attacks remain in the game.":"Stopped. Check the game before retrying.");
      if(!job.signal.aborted)setError(e instanceof Error?e.message:String(e));
    }finally{active.current=null;setMode("idle");}
  }
  return <section aria-label="New Barbs Auto">
    <header><h2>New Barbs Auto</h2><span>200 ms min.</span>
      {busy?<Button variant="destructive" onClick={()=>active.current?.abort()}>Stop</Button>:<Button variant="secondary" onClick={()=>action("scan")}>Scan</Button>}
    </header>
    {delegated&&<div className="account">Sitter · {controller.game_data.player.name||controller.game_data.player.id}</div>}
    <fieldset disabled={busy}>
      <label>Min fields<NumberSetting label="Min distance" min={0} max={1500} value={opts.minDistance} onChange={minDistance=>change({minDistance})}/></label>
      <label>Max fields<NumberSetting label="Max distance" min={0} max={1500} value={opts.maxDistance} onChange={maxDistance=>change({maxDistance})}/></label>
      <label>Min points<NumberSetting label="Min points" min={0} max={999999} value={opts.minPoints} onChange={minPoints=>change({minPoints})}/></label>
      <label>Max points<NumberSetting label="Max points" min={0} max={999999} value={opts.maxPoints} onChange={maxPoints=>change({maxPoints})}/></label>
      <label>Template<select aria-label="Template" value={opts.slot} onChange={e=>change({slot:e.target.value as Settings["slot"]})}><option value="a">A</option><option value="b">B</option></select></label>
      <label>Max sends<NumberSetting label="Max sends" min={1} max={1000} value={opts.limit} onChange={limit=>change({limit})}/></label>
    </fieldset>
    <div className="actions"><p>Automatic sends · Unapproved; use only with permission. Unknown villages may have defenses.</p>
      <Button disabled={busy||!ready} onClick={()=>action("send")}>Start</Button></div>
    <div role="status">{status}{confirmed>0&&mode!=="send"?" · "+confirmed+" confirmed this session":""}</div>
    {error&&<div role="alert">{error}</div>}
    {rows.length>0&&<div className="list"><table><thead><tr><th>Village</th><th>Points</th><th>Fields</th><th>Template</th></tr></thead>
      <tbody>{rows.map(o=><tr key={o.target.id}><td>{o.target.coord}</td><td>{o.points}</td><td>{o.distance.toFixed(2)}</td><td>{o.slot.toUpperCase()}</td></tr>)}</tbody></table></div>}
  </section>;
}
function launch(){
  try{
    verifyPage();
    const anchor=document.querySelector("#am_widget_Farm")!;
    openPanel(host,"new-barbs-open",<App/>,el=>anchor.before(el),{verifiedSitter:delegated});
  }catch(e){
    const box=document.createElement("p");box.setAttribute("role","alert");box.textContent="New Barbs Auto · "+(e instanceof Error?e.message:String(e));
    (document.querySelector("#content_value")||document.body).prepend(box);
  }
}
if(!document.body&&document.readyState==="loading")document.addEventListener("DOMContentLoaded",launch,{once:true});else launch();
