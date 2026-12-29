import { useState, useEffect, useRef } from "react";
import { openPanel } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { clock } from "../demeter/readers";
import { identify, parse, scan, verify, type Game, type Identity, type Report } from "./game";
import { connect, sync, type Room, type Snapshot } from "./room";
import { Board } from "./board";

const host = "micovi-aegis";
const reopen = "aegis-open";
const game = window as unknown as Game;
const storageKey = (id:Identity) => "micovi.aegis.1:"+id.context+":"+id.owner+":"+id.sitter;

function Panel({id}:{id:Identity}) {
  const local = storageKey(id);
  const [room,setRoom] = useState<Room>();
  const [invite,setInvite] = useState("");
  const [revealed,reveal] = useState(false);
  const [reports,setReports] = useState<Snapshot[]>([]);
  const [error,warn] = useState("");
  const [copied,markCopied] = useState(false);
  const [sharing,share] = useState(false);
  const [repeat,repeatEveryMinute] = useState(false);
  const [posted,post] = useState(false);
  const [busy,working] = useState(false);
  const [wall,tick] = useState(Date.now);
  const [now,setNow] = useState(()=>clock(document)*1000);
  const lock = useRef(false);
  const due = useRef(Infinity);
  const home = new URL(location.href).searchParams.get("screen")==="overview" ? id.home : undefined;
  async function run(task:()=>Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    working(true);
    warn("");
    try { await task(); }
    catch (e) {
      share(false);
      due.current = Infinity;
      warn((e instanceof Error ? e.message : "Connection failed.")+(room ? " Sync paused. Refresh to retry." : ""));
    } finally {
      lock.current = false;
      working(false);
    }
  }
  async function update(r:Room, mode:"read"|"all"|"village") {
    verify(id);
    let report:Report|undefined;
    if (mode!=="read") {
      const hits = mode==="all" ? await scan(id) : Array.from(parse(document,home,game.lang).values());
      if (mode==="village" && (!home || !hits.length || hits.some(h=>h.at < clock(document)*1000)))
        throw Error("No current village attacks found. Reload the page or use all villages.");
      verify(id);
      report = {owner:id.owner,player:id.player,scope:mode==="all"?"All":home!,hits};
      post(true);
    }
    const result = await sync(r,report?"put":"read",report);
    setReports(result.reports);
    const automatic = mode==="all" && repeat;
    share(automatic);
    due.current = Date.now()+(automatic?60000:30000);
    if (result.invalid) warn("Some reports could not be decrypted and were skipped.");
  }
  function join(code?:string,writer?:string) {
    return run(async()=>{
      verify(id);
      const r = await connect(id.context,code,writer);
      localStorage.setItem(local,JSON.stringify({code:r.code,writer:r.writer}));
      setRoom(r);
      setInvite("");
      reveal(!code);
      post(!!writer);
      due.current = Infinity;
      await update(r,"read");
    });
  }
  function leave(action:"stop"|"leave"|"close") {
    return run(async()=>{
      share(false);
      repeatEveryMinute(false);
      if (room && action!=="close" && (posted || action==="leave")) {
        await sync(room,"remove");
        post(false);
        setReports(items=>items.filter(item=>item.owner!==id.owner));
      }
      if (action==="leave") {
        localStorage.removeItem(local);
        setRoom(undefined);
        setReports([]);
        reveal(false);
        markCopied(false);
      }
      if (action==="close") document.getElementById(host)?.dispatchEvent(new Event("aegis-close"));
    });
  }
  useEffect(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(local)||"null");
      if (saved?.code && /^[\w-]{43}$/.test(saved.writer)) void join(saved.code,saved.writer);
    } catch { warn("Saved room unavailable. Enter your invite again."); }
  },[]);
  useEffect(()=>{
    const timer = setInterval(()=>{
      const stamp = Date.now();
      tick(stamp);
      try { setNow(clock(document)*1000); }
      catch { share(false); due.current = Infinity; warn("Game clock unavailable. Reload the page."); return; }
      if (room && stamp >= due.current && !lock.current) {
        due.current = stamp+60000;
        void run(()=>update(room,sharing?"all":"read"));
      }
    },1000);
    return ()=>clearInterval(timer);
  },[room,sharing]);
  return <section aria-label="Aegis tribe defense">
    <header>
      <svg width="26" height="30" viewBox="0 0 28 32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M14 2 26 6v9q-1 9-12 15Q3 24 2 15V6Z"/><path d="M14 6 22 9v6q-1 6-8 10-7-4-8-10V9Z"/>
        <path d="M14 8l2 5 4 2-4 1-2 6-2-6-4-1 4-2Z" fill="currentColor" stroke="none"/>
      </svg>
      <h2>Aegis <small>Tribe Defense</small></h2>
      <span role="status">{busy?"Syncing…":error && due.current===Infinity?"Paused":sharing?"Sharing · 60s":room?"Viewing · 30s":"Private room"}</span>
      <Button variant="ghost" aria-label="Close" disabled={busy} onClick={()=>leave("close")}>×</Button>
    </header>
    {!room ? <>
      <h3>Watch the gates together</h3>
      <p>One player creates a room. Everyone else joins with the same invite. Only share it privately. Anyone with the code can read or submit reports.</p>
      <form className="controls" onSubmit={e=>{ e.preventDefault(); void join(invite.trim()); }}>
        <input aria-label="Room invite" type="password" autoComplete="off" placeholder="Paste private invite" value={invite}
          onChange={e=>setInvite(e.target.value)} />
        <Button type="submit" disabled={busy || !invite.trim()}>Join room</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={()=>join()}>Create room</Button>
      </form>
    </> : <>
      <div className="controls">
        {!sharing && <Button disabled={busy} onClick={()=>run(()=>update(room,"all"))}>Share my attacks</Button>}
        {!sharing && <label><input type="checkbox" checked={repeat} disabled={busy} onChange={e=>repeatEveryMinute(e.target.checked)}/> Repeat every minute</label>}
        {!sharing && home && <Button variant="outline" disabled={busy} onClick={()=>run(()=>update(room,"village"))}>Share village once</Button>}
        {posted && <Button variant="outline" disabled={busy} onClick={()=>leave("stop")}>{sharing?"Stop sharing":"Remove my report"}</Button>}
        <Button variant="outline" disabled={busy} onClick={()=>run(()=>update(room,sharing?"all":"read"))}>Refresh</Button>
        <Button variant="ghost" onClick={()=>{reveal(!revealed);markCopied(false);}}>{revealed?"Hide invite":"Invite"}</Button>
        <Button variant="ghost" disabled={busy} onClick={()=>leave("leave")}>Leave</Button>
      </div>
      {revealed && <div className="invite">
        <b>Private invite</b> · Anyone with this code can read and submit reports.
        <div className="controls"><input aria-label="Private invite" readOnly value={room.code} onFocus={e=>e.target.select()} />
        <Button onClick={async()=>{try{await navigator.clipboard.writeText(room.code);markCopied(true);}
          catch{warn("Select the invite and copy it manually.");}}}>{copied?"Copied":"Copy invite"}</Button></div>
      </div>}
      <p>“Share my attacks” reads all villages. Enable repeat only with permission for automatic sharing.{home && " Sharing this village once replaces your report with the attacks on this page."} Closing stops updates. Reports expire after 15 minutes.</p>
      <Board reports={reports.filter(r=>wall-r.seen<900000)} now={now} wall={wall}/>
    </>}
    {error && <p role="alert">{error}</p>}
    <footer>Encrypted reports include player names, account ID, coordinates, unit labels and arrival times. Invites are saved in this browser.
      <br/><b>Unapproved script.</b> Use only with explicit game permission.</footer>
  </section>;
}

function App({id}:{id:Identity}) {
  const [visible,show] = useState(true);
  useEffect(()=>{
    const root = document.getElementById(host)!;
    const hide = ()=>show(false);
    const open = ()=>show(true);
    root.addEventListener(reopen,open);
    root.addEventListener("aegis-close",hide);
    return ()=>{root.removeEventListener(reopen,open); root.removeEventListener("aegis-close",hide);};
  },[]);
  return visible ? <Panel id={id}/> : null;
}

try {
  const url = new URL(location.href);
  const screen = url.searchParams.get("screen");
  if (url.pathname !== "/game.php" || !(screen==="overview" || screen==="overview_villages" && url.searchParams.get("mode")==="incomings"))
    throw Error("Open a village overview or Incomings first.");
  const id = identify(game.game_data);
  verify(id);
  clock(document);
  openPanel(host,reopen,<App id={id}/>,node=>(document.querySelector("#content_value") || document.body).prepend(node),{verifiedSitter:true});
} catch(e) { alert("Aegis · "+(e instanceof Error ? e.message : "Cannot open the board.")); }
