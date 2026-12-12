import { BUILDINGS, UNITS, type Building, type VillageEstimate } from "../core/building-unit-calculator";
import { RESOURCE_KEYS, type Resources } from "../../../shared/game";
import { GameIcon } from "./game-icon";

export const format = new Intl.NumberFormat("en-US").format;
export function duration(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const time = [seconds / 3600 % 24, seconds / 60 % 60, seconds % 60]
    .map(n => String(Math.floor(n)).padStart(2, "0")).join(":");
  return (d ? d + "d " : "") + time;
}

export function ResourceCells({ value }: { value: Resources | null }) {
  return <>{RESOURCE_KEYS.map(key => <td key={key}>{value ? format(value[key]) : "—"}</td>)}</>;
}

export function ResourceHeaders() {
  const labels = { wood: "Wood", stone: "Clay", iron: "Iron" } as const;
  return <>{RESOURCE_KEYS.map(key => <th key={key} scope="col">
    <span className="flex items-center justify-end gap-1"><GameIcon resource={key} size={16} />{labels[key]}</span>
  </th>)}</>;
}

const tableStyle = "w-full whitespace-nowrap text-right text-xs tabular-nums [&_th]:p-1 [&_td]:p-1 [&_tr>:first-child]:text-left [&_thead]:bg-accent [&_tbody_tr]:border-b [&_tbody_tr]:border-solid [&_tbody_tr]:border-accent";

export function Summary({ result: r }: { result: VillageEstimate }) {
  const occupied = r.buildingPop + r.unitPop;
  const ignored = r.units.filter(u => u.count && u.requires);
  return <aside aria-label="Results" className="space-y-3 rounded-md border border-solid border-input bg-secondary p-3 tabular-nums">
    <div className="flex items-start justify-between gap-3">
      <div>Village points<strong className="block text-xl">{format(r.points)}</strong></div>
      <div role="status" className={r.free < 0 ? "text-destructive" : "text-primary"}>
        {r.free < 0 ? "Over capacity" : "Free population"}<strong className="block text-xl">{format(Math.abs(r.free))}</strong>
      </div>
    </div>
    <div>
      <div className="flex justify-between"><strong className="flex items-center gap-1.5"><GameIcon building="farm" />Farm</strong><span>{format(occupied)} / {format(r.capacity)}</span></div>
      <div className="my-1.5 h-2 overflow-hidden rounded-full bg-accent">
        <div className={r.free < 0 ? "h-full bg-destructive" : "h-full bg-primary"}
          style={{ width: Math.min(100, 100 * occupied / Math.max(1, r.capacity)) + "%" }} />
      </div>
      <p>Buildings {format(r.buildingPop)} · Units {format(r.unitPop)}</p>
    </div>
    <div className="overflow-x-auto">
      <table className={tableStyle}>
        <thead><tr><th>Resources</th><ResourceHeaders /></tr></thead>
        <tbody>
          <tr><td>Buildings</td><ResourceCells value={r.buildingCost} /></tr>
          <tr><td>Units</td><ResourceCells value={r.unitCost} /></tr>
          <tr className="bg-background font-bold"><td>Total</td><ResourceCells value={r.totalCost} /></tr>
          <tr className="text-primary"><td>Production / h</td><ResourceCells value={r.production} /></tr>
        </tbody>
      </table>
      {!!r.unknownCosts.length && <p role="alert" className="text-destructive">Costs unavailable for {r.unknownCosts.map(id => UNITS[id]).join(", ")}.</p>}
      {!!ignored.length && <p role="alert" className="text-destructive">Excluded due to unmet requirements · {ignored.map(u => UNITS[u.id]).join(", ")}</p>}
    </div>
    <dl className="space-y-1">
      <div className="flex justify-between"><dt className="flex items-center gap-1.5"><GameIcon building="storage" />Warehouse</dt><dd className="font-bold">{format(r.storage)}</dd></div>
      <div className="flex justify-between"><dt className="flex items-center gap-1.5"><GameIcon building="market" />Merchants</dt><dd className="font-bold">{format(r.merchants)}</dd></div>
    </dl>
    <div>
      <h3 className="mb-1 border-b border-solid border-input pb-1 font-bold">Parallel recruitment</h3>
      {Object.entries(r.queues).map(([id, seconds]) =>
        <div className="flex justify-between py-0.5" key={id}>
          <span className="flex items-center gap-1.5"><GameIcon building={id as Building} size={16} />{BUILDINGS[id as Building]}</span>
          <span>{duration(seconds)}</span>
        </div>)}
    </div>
  </aside>;
}
