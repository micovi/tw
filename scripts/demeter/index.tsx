import { useEffect, useRef, useState } from "react";
import { openPanel } from "../../shared/panel";
import { NumberSetting } from "../../shared/number-setting";
import { Button } from "../../shared/ui/button";
import { duration } from "../../shared/format";
import { controller, groups, scope, check, delegated, verifyPage } from "./game";
import { settings, type Options, type Order } from "./planner";
import { continuous, exclusive, makeRound, sendOrder, type Round } from "./runner";

const host = "micovi-demeter";
const key = "micovi.demeter.v1:" + scope;

function Orders({ rows, enabled, send }: { rows: Order[]; enabled: boolean; send: (order: Order) => void }) {
  const [limit, setLimit] = useState(50);
  if (!rows.length) return null;
  return <div className="list" tabIndex={0} aria-label="Farm plan. Press Enter here to send the first row."
    onKeyDown={e => {
      if (enabled && e.key === "Enter" && e.target === e.currentTarget && !e.repeat) {
        e.preventDefault();
        send(rows[0]);
      }
    }}>
    <table><thead><tr><th>Origin</th><th>Target</th><th>Fields</th><th>Travel</th><th>Template</th></tr></thead>
      <tbody>{rows.slice(0,limit).map(o => <tr key={o.source.id + "-" + o.target.id}>
        <td>{o.source.name !== o.source.coord && <span>{o.source.name} </span>}{o.source.coord}</td>
        <td>{o.target.coord}</td><td>{o.distance.toFixed(2)}</td><td>{duration(o.travel)}</td>
        <td><Button type="button" size="sm" disabled={!enabled} onClick={() => send(o)}
          title={Object.entries(o.template.units).map(([id,n]) => n + " " + id).join(", ")}>
          {enabled ? "Send " : ""}{o.slot.toUpperCase()}</Button></td>
      </tr>)}</tbody>
    </table>
    {rows.length > limit && <Button variant="ghost" onClick={() => setLimit(n => n + 50)}>Show more</Button>}
  </div>;
}

function Demeter() {
  const [options, setOptions] = useState(() => {
    try { return settings(localStorage.getItem(key)); } catch { return settings(null); }
  });
  const [menu, setMenu] = useState(new Map<number, string>());
  const [message, setMessage] = useState("Loading groups…");
  const [error, setError] = useState("");
  const [rows, setRows] = useState<Order[]>([]);
  const [mode, setMode] = useState<"idle" | "plan" | "auto" | "send">("idle");
  const [armed, setArmed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [hidden, setHidden] = useState(false);
  const session = useRef<AbortController | null>(null);
  const round = useRef<Round | null>(null);
  const busy = mode !== "idle";
  const ready = menu.has(options.group);
  const nl = controller.game_data.market === "nl";
  function stop() { session.current?.abort(); }

  useEffect(() => {
    const load = new AbortController();
    const reopen = () => {
      setHidden(false);
      if (!session.current && !round.current) setRetry(n => n + 1);
    };
    const leave = () => { load.abort(); stop(); };
    window.addEventListener("pagehide", leave);
    document.getElementById(host)?.addEventListener("demeter-open", reopen);
    setError("");
    setMessage("Loading groups…");
    groups(load.signal).then(result => {
      setMenu(result);
      setMessage("Choose a group and preview its orders.");
    }).catch(e => { if (!load.signal.aborted) { setMessage(""); setError(e.message); } });
    return () => {
      leave();
      window.removeEventListener("pagehide", leave);
      document.getElementById(host)?.removeEventListener("demeter-open", reopen);
    };
  }, [retry]);

  function clear() { round.current = null; setRows([]); }
  function change(patch: Partial<Options>) {
    if (session.current) return;
    clear();
    setArmed(false);
    const next = { ...options, ...patch };
    setOptions(next);
    setMessage("Settings changed. Preview a fresh plan.");
    setError("");
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setError("Storage unavailable. Settings apply to this page only."); }
  }

  async function run(action: "plan" | "auto" | "send", order?: Order) {
    if (session.current || !ready || (action === "auto" && !armed)) return;
    const job = new AbortController();
    session.current = job;
    const opts = { ...options, newBarbs: nl && options.newBarbs };
    setMode(action);
    setError("");
    setMessage("Checking Loot Assistant…");
    if (action !== "send") clear();
    try {
      check();
      await exclusive(async () => {
        job.signal.throwIfAborted();
        if (action === "auto") {
          await continuous(opts, job.signal, (message, orders) => {
            setMessage(message);
            if (orders) setRows(orders);
          });
        } else if (action === "plan") {
          const preview = await makeRound(opts, job.signal);
          job.signal.throwIfAborted();
          round.current = preview;
          setRows([...preview.orders]);
          setMessage(preview.orders.length ? preview.orders.length + " planned · Click a row button to send one order." : "No eligible targets.");
        } else if (round.current && order) {
          await sendOrder(round.current, order, opts, job.signal);
          setRows([...round.current.orders]);
          setMessage("Sent to " + order.target.coord + " · " + round.current.orders.length + " left");
        }
      });
    } catch (e) {
      clear();
      const cancelled = job.signal.aborted && e === job.signal.reason;
      setMessage(cancelled ? "Stopped. Confirmed orders remain in the game." : "Stopped.");
      if (!cancelled) setError(e instanceof Error ? e.message : "Check the game page before restarting.");
    } finally {
      session.current = null;
      if (action === "auto") setArmed(false);
      setMode("idle");
    }
  }

  if (hidden) return null;
  return <section aria-label="Demeter">
    <header>
      <svg viewBox="0 0 32 32" width="30" height="30" fill="currentColor" aria-hidden="true">
        <path d="M16 1Q9 9 16 13Q23 9 16 1M5 6Q5 16 15 17Q14 9 5 6M27 6Q27 16 17 17Q18 9 27 6M5 15Q5 25 15 25Q14 18 5 15M27 15Q27 25 17 25Q18 18 27 15M15 13H17V31H15Z"/>
      </svg>
      <h2>Demeter <small>· Farm Planner</small></h2>
      {busy ? <Button variant="destructive" onClick={stop}>Stop</Button> :
        <><Button variant="secondary" disabled={!ready} onClick={() => run("plan")}>Preview plan</Button>
        <Button aria-label="Close" variant="ghost" onClick={() => { clear(); setArmed(false); setHidden(true); }}>×</Button></>}
    </header>
    {delegated && <div className="account">Sitter · <strong>{controller.game_data.player.name || "Player " + controller.game_data.player.id}</strong></div>}
    <fieldset disabled={busy || !menu.size}>
      <label>Village group<select aria-label="Village group" value={options.group} onChange={e => change({group:Number(e.target.value)})}>
        {!ready && <option value={options.group}>{menu.size ? "Choose a new group" : "Loading…"}</option>}
        {[...menu].map(([id,name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <label>Distance (fields)<NumberSetting min={1} max={1500} value={options.distance} label="Distance" onChange={distance => change({distance})}/></label>
      <label>Arrival gap (min)<NumberSetting min={1} max={1440} value={options.interval} label="Arrival gap" onChange={interval => change({interval})}/></label>
      <label>Template<select aria-label="Template" value={options.template} onChange={e => change({template:e.target.value as Options["template"]})}>
        <option value="auto">A · B after full loot</option><option value="a">Always A</option><option value="b">Always B</option>
      </select></label>
      <label className="check"><input type="checkbox" checked={options.losses} onChange={e => change({losses:e.target.checked})}/>Include partial losses</label>
      {nl && <label className="check"><input type="checkbox" checked={options.newBarbs} onChange={e => change({newBarbs:e.target.checked})}/>New barbarians</label>}
    </fieldset>
    <div className="continuous">
      <div><strong>Continuous farming</strong>
        <p>Sends orders automatically. Keep this tab open. Demeter reads fresh data every 5–10 minutes.</p>
        <p className="warning">Unapproved. Automatic sends are prohibited on Tribal Wars EN without explicit permission.</p>
      </div>
      {mode !== "auto" && <div className="launch">
        <label className="check"><input type="checkbox" checked={armed} disabled={busy || !ready} onChange={e => setArmed(e.target.checked)}/>Enable auto-send</label>
        <Button type="button" disabled={busy || !armed || !ready} onClick={() => run("auto")}>Start</Button>
      </div>}
    </div>
    <div role="status">{message}</div>
    {error && <div role="alert">{error} {!menu.size && <Button variant="outline" size="sm" onClick={() => setRetry(n => n + 1)}>Retry</Button>}</div>}
    <Orders rows={rows} enabled={!busy} send={o => void run("send", o)}/>
  </section>;
}

function showError(message: string) {
  const box = document.createElement("div");
  box.id = host + "-error";
  box.setAttribute("role", "alert");
  box.style.cssText = "background:#fff5da;color:#842a12;padding:10px;border:1px solid #977039;margin:8px 0;font:bold 13px Arial";
  box.textContent = "Demeter · " + message;
  (document.querySelector("#content_value") ?? document.body ?? document.documentElement).prepend(box);
  box.scrollIntoView?.({ block: "nearest" });
}

function launch() {
  document.getElementById(host + "-error")?.remove();
  try {
    verifyPage();
    const anchor = document.querySelector("#am_widget_Farm")!;
    const existing = document.getElementById(host);
    if (existing && existing.dataset.version !== "1.1.0") throw Error("An older copy is loaded. Stop it, refresh the page and run Demeter again.");
    openPanel(host, "demeter-open", <Demeter/>, el => {
      el.dataset.version = "1.1.0";
      anchor.before(el);
    }, { verifiedSitter: delegated });
    const panel = document.getElementById(host);
    if (!panel) throw Error("Cannot open the panel. Check your session and try again.");
    requestAnimationFrame(() => panel.scrollIntoView?.({ block: "nearest" }));
  } catch (e) {
    showError(e instanceof Error ? e.message : "Could not open Loot Assistant.");
  }
}

if (!document.body && document.readyState === "loading") document.addEventListener("DOMContentLoaded", launch, { once: true });
else launch();
