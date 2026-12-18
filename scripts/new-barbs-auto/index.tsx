import { useEffect, useRef, useState } from "react";
import { openPanel } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { NumberSetting } from "../../shared/number-setting";
import { verifyPage, delegated } from "../demeter/game";
import { check, controller, exclusive, preview, run, scope, RateLimited, remainingOrders, type Scan } from "./game";
import { SEND_GAP_MS, defaults, validate, type Settings, type NewOrder } from "./planner";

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
  const [rows,setRows]=useState<NewOrder[]>([]), [ready,setReady]=useState(false);
  const [resume,setResume]=useState<"Continue"|"Retry & continue"|null>(null);
  const saved=useRef<Scan|null>(null), active=useRef<AbortController|null>(null);
  const busy=mode!=="idle";
  useEffect(()=>{
    const stop=()=>active.current?.abort();
    window.addEventListener("pagehide",stop); return ()=>{window.removeEventListener("pagehide",stop);stop();};
  },[]);
  function change(patch:Partial<Settings>){
    if(active.current)return;
    const value={...opts,...patch};setOpts(value);setResume(null);setReady(false);saved.current=null;setRows([]);setError("");setStatus("Filters changed. Scan again.");
    try{localStorage.setItem(settingsKey,JSON.stringify(value));}catch{/* settings are optional */}
  }
  async function action(which:"scan"|"send"){
    if(active.current||which==="send"&&!saved.current)return;
    const job=new AbortController();active.current=job;setMode(which);setError("");setReady(false);
    if(which==="scan"){ saved.current=null;setResume(null);setRows([]); }
    try {
      check();validate(opts);
      await exclusive(async()=>{
        if(which==="scan"){
          setStatus("Reading world map, Loot Assistant and outgoing attacks…");
          const result=await preview(opts,job.signal);saved.current=result;setRows(result.orders);setReady(result.orders.length>0);
          setStatus(result.found+" new targets · "+result.capacity+" attacks with home troops · "+result.orders.length+" queued");
        }else{
          const scan=saved.current!;
          const count=await run(scan,opts,job.signal,(message,orders)=>{setStatus(message);setRows(orders);});
          saved.current=null;setResume(null);setRows([]);
          setStatus(count+(count === 1 ? " attack" : " attacks")+" confirmed. Scan again to start another session.");
        }
      });
    }catch(e){
      const batch = saved.current;
      let pending:NewOrder[] = [];
      if (batch?.started) {
        try { pending = remainingOrders(batch); }
        catch { setError("Cannot verify attack history. Check the game before scanning again."); }
      }
      if (pending.length && batch) {
        setRows(pending);
        setResume(e instanceof RateLimited ? "Retry & continue" : "Continue");
        setReady(true);
        setStatus("Paused · "+batch.confirmed+" confirmed · "+pending.length+" left. Targets will be rechecked.");
      } else {
        saved.current=null;setResume(null);setRows([]);
        setStatus("Stopped. Check the game before scanning again.");
      }
      if (!job.signal.aborted || e !== job.signal.reason) setError(e instanceof Error ? e.message : String(e));
    }finally{active.current=null;setMode("idle");}
  }
  return <section aria-label="New Barbs Auto">
    <header><h2>New Barbs Auto</h2><span>{SEND_GAP_MS} ms min.</span>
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
    <div className="actions"><p>Automatic sends require permission. This script is unapproved. Unknown villages may have defenses.</p>
      <Button disabled={busy||!ready} onClick={()=>action("send")}>{resume ?? "Start"}</Button></div>
    <div role="status">{status}</div>
    {error&&<div role="alert">{error}</div>}
    {rows.length>0&&<div className="list"><table><thead><tr><th>Village</th><th>Points</th><th>Fields</th><th>Template</th></tr></thead>
      <tbody>{rows.map(o=><tr key={o.target.id}><td>{o.target.coord}</td><td>{o.points}</td><td>{o.distance.toFixed(2)}</td><td>{o.slot.toUpperCase()}</td></tr>)}</tbody></table></div>}
  </section>;
}
function launch(){
  try{
    verifyPage();
    const anchor=document.querySelector("#am_widget_Farm")!;
    const existing = document.getElementById(host);
    if (existing && existing.dataset.version !== "1.1.0") throw Error("Stop the old version, reload Loot Assistant and run the command again.");
    openPanel(host,"new-barbs-open",<App/>,el=>{
      el.dataset.version = "1.1.0";
      anchor.before(el);
    },{verifiedSitter:delegated});
  }catch(e){
    const box=document.createElement("p");box.setAttribute("role","alert");box.textContent="New Barbs Auto · "+(e instanceof Error?e.message:String(e));
    (document.querySelector("#content_value")||document.body).prepend(box);
  }
}
if(!document.body&&document.readyState==="loading")document.addEventListener("DOMContentLoaded",launch,{once:true});else launch();
