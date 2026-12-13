import { useEffect, useMemo, useRef, useState } from "react";
import { openPanel } from "../../shared/panel";
import { Button } from "../../shared/ui/button";
import { NumberSetting } from "../../shared/number-setting";
import { GameGraphics, GameIcon } from "../../shared/game-icon";
import { format, duration } from "../../shared/format";
import { optimizeScavenge, type ScavengeAllocation } from "./optimizer";
import { readScreen, types, type Snapshot } from "./screen";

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

function Planner({ data }: { data: Snapshot }) {
  const [editing, setEditing] = useState(false);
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
  const columns = slots.map(slot => plan.find(p => p.id === slot.id));
  const warning = !selected.length
    ? slots.some(s => !s.status) ? "Select at least one scavenging option." : "No free options. Refresh after a squad returns or an option unlocks."
    : population < data.minimum ? "Choose troops with at least " + data.minimum + " population after reserves."
    : !plan.length ? "No valid plan. Refresh the scavenging screen and try again." : "";
  return <>
    <div className="summary" aria-live="polite">
      <div><strong>{format(Math.round(hourly))}</strong> resources / hour</div>
      <span>{format(total)} haul across {plan.length} {plan.length === 1 ? "squad" : "squads"}</span>
      <span>Last return in <b>{last ? duration(last) : "—"}</b></span>
    </div>
    <div className="switcher" role="group" aria-label="View">
      <Button size="sm" variant={editing ? "default" : "outline"} aria-pressed={editing} onClick={() => setEditing(true)}>Troops</Button>
      <Button size="sm" variant={!editing ? "default" : "outline"} aria-pressed={!editing} onClick={() => setEditing(false)}>Squads</Button>
    </div>
    <div className="settings">
      <label>Use <NumberSetting label="Percentage after reserves" min={0} max={100} value={percent}
        className="w-16" onChange={setPercent} />% after reserves</label>
      <span className="hint">{data.demo ? "Edit counts to try a different army." : "Reserve troops to keep them at home."}</span>
    </div>
    {warning && <p role="status">{warning}</p>}
    <div className="ledger" data-edit={editing} tabIndex={0} role="region" aria-label="Troops and scavenging estimates">
      <table>
        <thead><tr>
          <th scope="col">Troops</th><th scope="col">At home</th><th scope="col">Reserve</th>
          {slots.map(s => <th scope="col" key={s.id}>
            <label><input type="checkbox" checked={s.enabled} disabled={!!s.status} aria-label={"Option " + ranks[s.id]}
              onChange={() => setExcluded(s.enabled ? [...excluded, s.id] : excluded.filter(id => id !== s.id))}/>
              <b>{ranks[s.id]}</b></label><small>{s.status || Math.round(s.lootFactor * 100) + "% haul"}</small>
          </th>)}
        </tr></thead>
        <tbody>{units.map(unit => {
          const label = types[unit.id][0];
          const update = (patch: Partial<typeof unit>) => setChanges({...changes, [unit.id]: {...changes[unit.id], ...patch}});
          return <tr key={unit.id}>
            <th scope="row"><label><input type="checkbox" checked={unit.enabled} onChange={() => update({enabled:!unit.enabled})}/>
              <GameIcon unit={unit.id}/>{label}</label></th>
            <td>{data.demo ? <NumberSetting label={label + " at home"} min={0} max={100000} value={unit.count}
              onChange={count => update({ count })}/> : format(unit.count)}</td>
            <td><NumberSetting label={label + " reserve"} min={0} max={100000} disabled={!unit.enabled} value={unit.keep}
              onChange={keep => update({keep})}/></td>
            {columns.map((s,i) => <td key={i}>{s?.units[unit.id] ? format(s.units[unit.id]) : <span className="empty">—</span>}</td>)}
          </tr>;
        })}</tbody>
        <tfoot>
          <tr><th scope="row" colSpan={3}>Trip duration</th>
            {columns.map((s,i) => <td key={i}>{s ? <><span className="full-time">{duration(s.seconds)}</span><span className="short-time" title={duration(s.seconds)}>{Math.floor(s.seconds / 3600)}h {Math.floor(s.seconds / 60) % 60}m</span>
              <meter min="0" max={last} value={s.seconds} aria-label={"Trip duration in seconds for option " + ranks[s.id]}/></> : "—"}</td>)}
          </tr>
          <tr><th scope="row" colSpan={3}>Haul per trip</th>{columns.map((s,i) => <td key={i}>{s ? format(s.loot) : "—"}</td>)}</tr>
          <tr><th scope="row" colSpan={3}>Resources / hour</th>{columns.map((s,i) => <td key={i}>{s ? format(Math.round(perHour(s))) : "—"}</td>)}</tr>
        </tfoot>
      </table>
    </div>
    <footer>Hourly estimates assume each squad leaves again as soon as it returns. Send squads manually in the game.</footer>
  </>;
}

function Optimizer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, setRevision] = useState(0);
  const data = useMemo(() => { try { return readScreen(); } catch { return null; } }, [revision]);
  const reload = () => setRevision(n => n + 1);
  useEffect(() => {
    dialog.current?.showModal();
    const open = () => { reload(); if (!dialog.current?.open) dialog.current?.showModal(); };
    document.addEventListener(reopen, open);
    return () => document.removeEventListener(reopen, open);
  }, []);
  return <dialog ref={dialog} lang="en" aria-labelledby="heading"
    onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}>
    <header>
      <Compass/><h1 id="heading">Scavenge Optimizer</h1>
      <Button size="sm" variant="ghost" onClick={reload}>{data?.demo ? "Reset" : "Refresh"}</Button>
      <Button size="icon" variant="ghost" aria-label="Close" onClick={() => dialog.current?.close()}>
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13"/></svg>
      </Button>
    </header>
    {data ? <GameGraphics key={data.demo ? revision : "live"}><Planner data={data}/></GameGraphics> :
      <p role="alert">Open Rally point → Scavenging in a single village. Wait for the troop counts to appear, then run the script again.</p>}
  </dialog>;
}
openPanel("tw-scavenge-optimizer", reopen, <Optimizer />);
