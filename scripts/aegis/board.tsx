import type { Hit } from "./game";
import type { Snapshot } from "./room";
import { duration } from "../../shared/format";

export function time(at:number, precise=true) {
  const text = new Date(at).toISOString();
  return text.slice(11,19) + ":" + (precise ? text.slice(20,23) : "???");
}
export function split(a:Hit,b?:Hit) {
  if (!b || !a.precise || !b.precise || a.to !== b.to) return null;
  const gap = b.at - a.at;
  return gap >= 0 && gap <= 2000 ? {gap,mid: gap > 1 ? time(a.at + Math.floor(gap/2)) : null} : null;
}
export function Board({reports,now,wall}:{reports:Snapshot[]; now:number; wall:number}) {
  const groups = reports.flatMap(r => {
    const villages = new Map<string,Hit[]>();
    for (const hit of r.hits) {
      if (hit.at + (hit.precise ? 0 : 999) < now) continue;
      if (!villages.has(hit.to)) villages.set(hit.to,[]);
      villages.get(hit.to)!.push(hit);
    }
    return Array.from(villages,([to,hits])=>({r,to,hits:hits.sort((a,b)=>a.at-b.at)}));
  }).sort((a,b)=>a.hits[0].at-b.hits[0].at);
  const total = groups.reduce((n,g)=>n+g.hits.length,0);
  return <>
    <div className="summary"><strong>{total} incoming</strong> · {groups.length} villages · {reports.length} reports
      <span>Server time {time(now).slice(0,8)}</span></div>
    {reports.length > 0 && <div className="scouts">{reports.map(r=><span key={r.owner} className={wall-r.seen>=120000?"old":""}>
      {r.player} · {r.scope === "All" ? "all villages" : r.scope} · {Math.max(0,Math.floor((wall-r.seen)/1000))}s ago
      {wall-r.seen>=120000 && " · stale"}</span>)}</div>}
    {!groups.length ? <p>{reports.length ? "No future attacks in these reports." : "Waiting for the first report. Share your invite privately with your tribe."}</p> :
    <div className="scroll"><table>
      <thead><tr><th>Attacker</th><th>Origin</th><th>Label</th><th>Arrival</th><th>In</th><th>Gap / split midpoint</th></tr></thead>
      {groups.map(({r,to,hits})=><tbody key={r.owner+":"+to}>
        <tr><th colSpan={6} scope="rowgroup">{r.player} · {to} <small>× {hits.length}</small>{wall-r.seen>=120000 && " · stale report"}</th></tr>
        {hits.map((h,i)=>{
          const slot = split(h,hits[i+1]);
          const d = new Date(h.at);
          return <tr key={i}>
            <td>{h.attacker}</td><td>{h.from}</td><td className={h.unit==="Noble"?"old":""}>{h.unit}</td>
            <td>{d.getUTCDate()}/{d.getUTCMonth()+1} <b>{time(h.at,h.precise)}</b></td>
            <td>{duration(Math.max(0,Math.ceil((h.at-now)/1000)))}</td>
            <td>{slot ? <strong>{slot.gap} ms · {slot.mid || "No gap"}</strong> : "—"}</td>
          </tr>;
        })}
      </tbody>)}
    </table></div>}
    {!!total && <p>Midpoints use the next arrival within 2 seconds. Verify command labels and timings in game before splitting.</p>}
  </>;
}
