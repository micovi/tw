import { useLayoutEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { openPanel, panelContent } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { NumberSetting } from "../../shared/number-setting";
import { GameGraphics, GameIcon } from "../../shared/game-icon";
import { format, duration } from "../../shared/format";
import { optimizeScavenge, type ScavengeAllocation } from "./optimizer";
import { placeOptimizer, readScreen, types, type Squad, type Snapshot } from "./screen";

const panelId = "tw-scavenge-optimizer";
const reopen = "tw:scavenge-open";
const ranks = ["", "I", "II", "III", "IV"];
const perHour = (s: ScavengeAllocation) => s.loot * 3600 / s.seconds;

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

function Recommendation({ slot, squad, enabled, toggle }: {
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
  const [percent, setPercent] = useState(100);
  const available = units.map(u => ({ ...u, count: u.enabled ? Math.floor(Math.max(0, u.count - u.keep) * percent / 100) : 0 }));
  const selected = slots.filter(s => s.enabled);
  const population = available.reduce((sum, u) => sum + u.count * u.pop, 0);
  let plan: ScavengeAllocation[] = [];
  try { plan = optimizeScavenge(available, selected, data.minimum); }
  catch { /* A changed game API should leave the controls usable. */ }
  const total = plan.reduce((sum,s) => sum + s.loot, 0);
  const hourly = plan.reduce((sum,s) => sum + perHour(s), 0);
  const last = Math.max(0, ...plan.map(s => s.seconds));
  const warning = !selected.length
    ? slots.some(s => !s.status) ? "Select at least one scavenging option." : "No free options. Refresh after a squad returns or an option unlocks."
    : population < data.minimum ? "Choose troops with at least " + data.minimum + " population after reserves."
    : !plan.length ? "No valid plan. Refresh the scavenging screen and try again." : "";
  return <>
    <header>
      <Compass/><h2 id="heading">Scavenge Optimizer</h2>
      <label>Use <NumberSetting label="Percentage after reserves" min={0} max={100} value={percent}
        className="w-16" onChange={setPercent} />%</label>
      <Button type="button" size="sm" variant="outline" aria-expanded={editing} aria-controls="reserves"
        onClick={() => setEditing(!editing)}>Troops &amp; reserves <span aria-hidden="true">{editing ? "▴" : "▾"}</span></Button>
      <Button type="button" size="sm" onClick={reload}>{data.demo ? "Reset" : "Refresh"}</Button>
      <Button type="button" size="icon" variant="ghost" aria-label="Close" onClick={close}>×</Button>
    </header>
    <div id="reserves" hidden={!editing}>
      <div className="unit-grid">{units.map(unit => {
        const label = types[unit.id][0];
        const update = (patch: Partial<typeof unit>) => setChanges({...changes, [unit.id]: {...changes[unit.id], ...patch}});
        return <div key={unit.id}>
          <label><input type="checkbox" checked={unit.enabled} onChange={() => update({enabled:!unit.enabled})}/>
            <GameIcon unit={unit.id}/>{label}</label>
          <label>Home {data.demo ? <NumberSetting label={label + " at home"} min={0} max={100000} value={unit.count}
            onChange={count => update({ count })}/> : <b>{format(unit.count)}</b>}</label>
          <label>Keep <NumberSetting label={label + " reserve"} min={0} max={100000} disabled={!unit.enabled} value={unit.keep}
            onChange={keep => update({keep})}/></label>
        </div>;
      })}</div>
      <p>The percentage applies after reserves. Hourly estimates assume immediate repeat trips.</p>
    </div>
    {warning ? <p role="status">{warning}</p> : <div className="summary" aria-live="polite">
      <span><strong>{format(Math.round(hourly))}</strong> resources / hour</span>
      <span><b>{format(total)}</b> haul across {plan.length} {plan.length === 1 ? "squad" : "squads"}</span>
      <span>Last return in <b>{duration(last)}</b></span>
    </div>}
    {!closed && slots.map(slot => <Recommendation key={slot.id} slot={slot} enabled={slot.enabled}
      squad={plan.find(p => p.id === slot.id)}
      toggle={() => setExcluded(slot.enabled ? [...excluded, slot.id] : excluded.filter(id => id !== slot.id))}/>)}
  </>;
}

function Optimizer() {
  const [revision, setRevision] = useState(0);
  const [closed, setClosed] = useState(false);
  const data = useMemo(() => { try { return readScreen(); } catch { return null; } }, [revision]);
  function reload() {
    placeOptimizer(document.getElementById(panelId)!);
    setRevision(n => n + 1);
    setClosed(false);
  }
  useLayoutEffect(() => {
    const host = document.getElementById(panelId)!;
    host.addEventListener(reopen, reload);
    return () => host.removeEventListener(reopen, reload);
  }, []);
  useLayoutEffect(() => {
    document.getElementById(panelId)!.hidden = closed;
  }, [closed]);
  const close = () => setClosed(true);
  return <section hidden={closed} lang="en" aria-label="Scavenge Optimizer"
    onKeyDown={event => {
      event.stopPropagation();
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
    }} onKeyUp={event => event.stopPropagation()}>
    {data ? <GameGraphics key={data.demo ? revision : "live"}>
      <Planner data={data} closed={closed} reload={reload} close={close}/>
    </GameGraphics> : <div className="notice">
      <p role="alert">Open Rally point → Scavenging in a single village and wait for the troops and options to load.</p>
      <Button type="button" size="sm" onClick={reload}>Retry</Button>
      <Button type="button" size="sm" variant="outline" onClick={close}>Close</Button>
    </div>}
  </section>;
}
openPanel(panelId, reopen, <Optimizer />, placeOptimizer);
