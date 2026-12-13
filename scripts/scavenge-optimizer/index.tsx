import { useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { detectCaptcha } from "../../shared/captcha-detector";
import { openPanel, panelContent } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { NumberSetting } from "../../shared/number-setting";
import { GameGraphics, GameIcon } from "../../shared/game-icon";
import { format, duration } from "../../shared/format";
import { optimizeScavenge, type ScavengeGoal, type ScavengeAllocation } from "./optimizer";
import { fillSquad, matchesSquad, placeOptimizer, readScreen, types, type Squad, type Snapshot } from "./screen";

const panelId = "tw-scavenge-optimizer";
const reopen = "tw:scavenge-open";
const ranks = ["", "I", "II", "III", "IV"];
const perHour = (s: ScavengeAllocation) => s.loot * 3600 / s.seconds;

export function GoalSelector({ goal, onChange }: { goal: ScavengeGoal; onChange: (goal: ScavengeGoal) => void }) {
  return <div className="scav-goal" role="group" aria-label="Scavenging goal">
    {(["hourly", "equal"] as const).map(value =>
      <Button key={value} type="button" size="sm" variant="ghost" aria-pressed={goal === value}
        onClick={() => onChange(value)}>
        {value === "hourly" ? "Max resources/hour" : "Equal return time"}
      </Button>)}
  </div>;
}

function Compass() {
  return <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="15" strokeDasharray="1 3"/>
    {[0,90,180,270].map(angle => <g key={angle} transform={"rotate(" + angle + " 24 24)"}>
      <path d="M24 2 28 20 24 24 20 20Z"/><path d="M24 2 28 20 24 24Z" fill="currentColor"/>
      <path d="M28 17 36 12 31 20"/>
    </g>)}
    <circle cx="24" cy="24" r="3" fill="#204332"/>
  </svg>;
}

type FillResult = { squad: ScavengeAllocation; status: "checking" | "filled" | "failed" };

function Recommendation({ slot, squad, enabled, toggle, fill, result }: {
  fill: (squad: ScavengeAllocation) => void; result?: FillResult;
  slot: Squad; squad?: ScavengeAllocation; enabled: boolean; toggle: () => void;
}) {
  const target = useMemo(() => {
    const host = document.createElement("div");
    host.dataset.twRecommendation = String(slot.id);
    return { host, mount: panelContent(host) };
  }, [slot.card, slot.id]);
  useLayoutEffect(() => {
    if (target.host.parentNode !== slot.card) slot.card.append(target.host);
  });
  useLayoutEffect(() => () => target.host.remove(), [target]);
  useLayoutEffect(() => {
    if (document.documentElement.dataset.demo) return;
    // Leave room for the game's bottom-aligned actions even when they wrap.
    target.host.style.paddingBottom = "38px";
    let footer = slot.card.querySelector<HTMLElement>(".free_send_button");
    while (footer && footer !== slot.card && getComputedStyle(footer).position !== "absolute") {
      footer = footer.parentElement;
    }
    if (!footer || footer === slot.card || !window.ResizeObserver) return;
    const actions = footer;
    const measure = () => {
      const bottom = parseFloat(getComputedStyle(actions).bottom) || 0;
      const space = Math.ceil(actions.getBoundingClientRect().height + bottom + 6);
      target.host.style.paddingBottom = Math.max(38, space) + "px";
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(actions);
    return () => observer.disconnect();
  }, [target, slot]);
  const rank = ranks[slot.id];
  return createPortal(<article lang="en" aria-label={"Recommendation for option " + rank}
    onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <label className="include">
      <input type="checkbox" checked={enabled} disabled={!!slot.status}
        aria-label={"Include option " + rank} onChange={toggle}/>
      {slot.status || (enabled ? "Included" : "Excluded")}
      <span>{Math.round(slot.lootFactor * 100)}%</span>
    </label>
    {squad ? <>
      <dl className="troops">
        {(Object.keys(squad.units) as (keyof typeof types)[]).map(id => <div key={id}>
          <dt><GameIcon unit={id} size={16}/>{types[id][0]}</dt><dd>{squad.units[id] ? format(squad.units[id]) : '—'}</dd>
        </div>)}
      </dl>
      <dl className="yield">
        <div><dt>Duration</dt><dd>{duration(squad.seconds)}</dd></div>
        <div><dt>Haul</dt><dd>{format(squad.loot)}</dd></div>
        <div><dt>Per hour</dt><dd>{format(Math.round(perHour(squad)))}</dd></div>
      </dl>
      <Button className="fill" type="button" size="sm" aria-label={"Fill option " + rank}
        onClick={() => fill(squad)}>{result?.status === "checking" ? "Checking…" : result?.status === "filled" ? "✓ Filled" : "Fill"}</Button>
      {result?.status === "failed" && <p role="alert">Squad not confirmed. Check troop counts and capacity before sending.</p>}
    </> : enabled && <p>No troops allocated</p>}
  </article>, target.mount);
}

function Planner({ data, closed, reload, close }: {
  data: Snapshot; closed: boolean; reload: () => void; close: () => void;
}) {
  const [editing, setEditing] = useState(data.demo);
  const [changes, setChanges] = useState<Record<string, { count?: number; enabled?: boolean; keep?: number }>>({});
  const [excluded, setExcluded] = useState<number[]>([]);
  const units = data.army.map(unit => ({ ...unit, enabled: unit.id !== "knight", keep: 0, ...changes[unit.id] }));
  const slots = data.slots.map(slot => ({...slot, enabled: !slot.status && !excluded.includes(slot.id)}));
  const [goal, setGoal] = useState<ScavengeGoal>("hourly");
  const [percent, setPercent] = useState(100);
  const [result, setResult] = useState<FillResult>();
  useLayoutEffect(() => {
    setResult(undefined);
    const widget = document.querySelector("table.candidate-squad-widget");
    const clear = () => setResult(undefined);
    widget?.addEventListener("input", clear);
    widget?.addEventListener("change", clear);
    return () => {
      widget?.removeEventListener("input", clear);
      widget?.removeEventListener("change", clear);
    };
  }, [changes, excluded, percent, goal, data, closed]);

  useLayoutEffect(() => {
    if (result?.status !== "checking") return;
    const timer = window.setTimeout(() => {
      const confirmed = matchesSquad(result.squad, data);
      setResult({ squad: result.squad, status: confirmed ? "filled" : "failed" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [result, data]);

  function fill(squad: ScavengeAllocation) {
    // Recheck the screen in case a squad left between one-second updates.
    const current = snapshot();
    const ok = !!current && !detectCaptcha().found && sameScreen(data, current)
      && current.slots.some(slot => slot.id === squad.id && !slot.status)
      && fillSquad(squad, current);
    setResult({ squad, status: ok ? "checking" : "failed" });
  }

  const available = units.map(u => ({ ...u, count: u.enabled ? Math.floor(Math.max(0, u.count - u.keep) * percent / 100) : 0 }));
  const selected = slots.filter(s => s.enabled);
  const population = available.reduce((sum, u) => sum + u.count * u.pop, 0);
  let plan: ScavengeAllocation[] = [];
  try { plan = optimizeScavenge(available, selected, data.minimum, goal); }
  catch { /* A changed game API should leave the controls usable. */ }
  const total = plan.reduce((sum,s) => sum + s.loot, 0);
  const last = Math.max(0, ...plan.map(s => s.seconds));
  const hourly = goal === "equal" && last ? total * 3600 / last : plan.reduce((sum,s) => sum + perHour(s), 0);
  const warning = !selected.length
    ? slots.some(s => !s.status) ? "Select at least one scavenging option." : "No free options. The plan will update when a squad returns or an option unlocks."
    : population < data.minimum ? "Choose troops with at least " + data.minimum + " population after reserves."
    : !plan.length ? "No valid plan for the current troops and options." : "";
  return <>
    <header>
      <Compass/><h2 id="heading">Kairos <span>· Scavenge Optimizer</span></h2>
      <GoalSelector goal={goal} onChange={setGoal}/>
      <label>Use <NumberSetting label="Percentage after reserves" min={0} max={100} value={percent}
        className="w-16" onChange={setPercent} />%</label>
      <Button type="button" size="sm" variant="outline" aria-expanded={editing} aria-controls="reserves"
        onClick={() => setEditing(!editing)}>Troops &amp; reserves <span aria-hidden="true">{editing ? "▴" : "▾"}</span></Button>
      {data.demo && <Button type="button" size="sm" onClick={() => {
        document.querySelectorAll<HTMLInputElement>("table.candidate-squad-widget .unitsInput").forEach(field => field.value = "");
        reload();
      }}>Reset</Button>}
      <Button type="button" size="icon" variant="ghost" aria-label="Close" onClick={close}>×</Button>
    </header>
    <div id="reserves" hidden={!editing}>
      <div className={data.demo ? "unit-grid" : "unit-grid compact"}>{units.map(unit => {
        const label = types[unit.id][0];
        const update = (patch: Partial<typeof unit>) => setChanges({...changes, [unit.id]: {...changes[unit.id], ...patch}});
        return <div key={unit.id}>
          <label title={label}><input type="checkbox" aria-label={label} checked={unit.enabled} onChange={() => update({enabled:!unit.enabled})}/>
            <GameIcon unit={unit.id} size={20}/><span>{label}</span></label>
          <label>Home {data.demo ? <NumberSetting label={label + " at home"} min={0} max={100000} value={unit.count}
            onChange={count => update({ count })}/> : <b>{format(unit.count)}</b>}</label>
          <label>Keep <NumberSetting label={label + " reserve"} min={0} max={100000} disabled={!unit.enabled} value={unit.keep}
            onChange={keep => update({keep})}/></label>
        </div>;
      })}</div>
      <p>The percentage applies after reserves. {goal === "equal" ? "Squads leave together again after the last return." : "Each squad leaves again as soon as it returns."}</p>
    </div>
    {warning ? <p role="status">{warning}</p> : <div className="summary" aria-live="polite">
      <span><strong>{format(Math.round(hourly))}</strong> resources / hour</span>
      <span><b>{format(total)}</b> haul across {plan.length} {plan.length === 1 ? "squad" : "squads"}</span>
      <span>Last return in <b>{duration(last)}</b></span>
    </div>}
    {!closed && slots.map(slot => <Recommendation key={slot.id} slot={slot} enabled={slot.enabled}
      squad={plan.find(p => p.id === slot.id)} fill={fill} result={result?.squad.id === slot.id ? result : undefined}
      toggle={() => setExcluded(slot.enabled ? [...excluded, slot.id] : excluded.filter(id => id !== slot.id))}/>)}
  </>;
}

function snapshot() {
  try { return readScreen(); } catch { return null; }
}

function sameScreen(previous: Snapshot, next: Snapshot) {
  return previous.minimum === next.minimum && JSON.stringify(previous.army) === JSON.stringify(next.army)
    && previous.slots.length === next.slots.length && previous.slots.every((slot, i) => {
      const other = next.slots[i];
      return slot.id === other.id && slot.card === other.card && slot.status === other.status
        && slot.lootFactor === other.lootFactor && !!slot.card.querySelector("[data-tw-recommendation]");
    });
}

function Optimizer() {
  const [revision, setRevision] = useState(0);
  const [closed, setClosed] = useState(false);
  const [data, setData] = useState(snapshot);
  const [waiting, setWaiting] = useState(!data);
  // Retain the planner's settings across transient redraws of the game.
  function sync(force = false) {
    const next = snapshot();
    if (!next) { setWaiting(true); return; }
    if (force || waiting || !data || !sameScreen(data, next)) {
      placeOptimizer(document.getElementById(panelId)!);
      setData(next);
      setWaiting(false);
    }
  }
  function reload() {
    sync(true);
    setRevision(n => n + 1);
    setClosed(false);
  }
  useLayoutEffect(() => {
    const host = document.getElementById(panelId)!;
    if (!host) return;
    host.hidden = closed;
    host.addEventListener(reopen, reload);
    const timer = closed || data?.demo ? undefined : window.setInterval(() => {
      if (!host.isConnected || detectCaptcha().found) { setClosed(true); return; }
      sync();
    }, 1000);
    return () => {
      window.clearInterval(timer);
      host.removeEventListener(reopen, reload);
    };
  }, [closed, data, waiting]);
  const close = () => setClosed(true);
  return <section hidden={closed} lang="en" aria-label="Kairos · Scavenge Optimizer"
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    }} onKeyUp={event => event.stopPropagation()}>
    {data && <div hidden={waiting}><GameGraphics key={data.demo ? revision : "live"}>
      <Planner data={data} closed={closed || waiting} reload={reload} close={close}/>
    </GameGraphics></div>}
    {waiting && <div className="notice">
      <p role="alert">Open Rally point → Scavenging in a single village and wait for the troops and options to load.</p>
      <Button type="button" size="sm" variant="outline" onClick={close}>Close</Button>
    </div>}
  </section>;
}
openPanel(panelId, reopen, <Optimizer />, placeOptimizer);
