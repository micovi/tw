import { t } from "../core/calculator-language";
import type { ReactNode } from "react";
import { NumberSetting } from "../../../shared/number-setting";
import { Button } from "../../../shared/ui/button";
import {
  BUILDINGS, UNITS, BONUS_GROUPS, MAX_UNITS, maxBonus,
  type Bonus, type Levels, type Simulation, type VillageEstimate,
} from "../core/building-unit-calculator";
import { ResourceCells, ResourceHeaders, format, duration } from "./summary";
import { GameIcon } from "./game-icon";

function RowName({ icon, label, requires }: { icon: ReactNode; label: string; requires: string }) {
  return <th scope="row">
    <div className="flex items-center gap-2">
      {icon}
      <div>
        {label}
        {requires && <small className="mt-0.5 block text-[11px] leading-tight font-normal text-[#844315]">
          {t("Necesită")} {requires}
        </small>}
      </div>
    </div>
  </th>;
}

function LevelInput({ building: b, onChange }: {
  building: VillageEstimate["buildings"][number]; onChange: (level: number) => void;
}) {
  const disabled = !!b.requires && b.level === 0;
  const name = t(BUILDINGS[b.id]);
  function step(delta: -1 | 1) {
    const action = delta === 1 ? t("Crește nivelul") : t("Scade nivelul");
    return <Button variant="ghost" size="icon" className="h-7 w-6 shrink-0 rounded-none text-[#684213] disabled:opacity-40"
      disabled={disabled || b.level + delta < b.min || b.level + delta > b.max}
      aria-label={action + " · " + name} onClick={() => onChange(b.level + delta)}>
      <svg viewBox="0 0 16 16" aria-hidden="true" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M3 8h10" />{delta === 1 && <path d="M8 3v10" />}
      </svg>
    </Button>;
  }
  return <div className="calc-field mx-auto w-fit" title={name + " · " + b.min + "–" + b.max}>
    {step(-1)}
    <NumberSetting label={name} className="w-[36px] shrink-0 text-center" min={b.min} max={b.max} value={b.level}
      disabled={disabled} onChange={onChange} />
    {step(1)}
  </div>;
}

export function BuildingTable({ result, onChange }: {
  result: VillageEstimate; onChange: (levels: Levels) => void;
}) {
  return <table className="calc-table" aria-label={t("Clădiri")}>
    <thead><tr>
      <th scope="col">{t("Clădire")}</th><th scope="col" className="text-center">{t("Nivel")}</th>
      <ResourceHeaders /><th scope="col" title={t("Populație")}>Pop.</th><th scope="col">{t("Puncte")}</th>
    </tr></thead>
    <tbody>{result.buildings.map(b => <tr key={b.id}>
      <RowName icon={<GameIcon building={b.id} size={22} />} label={t(BUILDINGS[b.id])} requires={b.requires} />
      <td><LevelInput building={b} onChange={n => onChange({ [b.id]: n })} /></td>
      <ResourceCells value={b.cost} /><td>{format(b.pop)}</td><td>{format(b.score)}</td>
    </tr>)}</tbody>
    <tfoot><tr><th scope="row" colSpan={2}>{t("Ultimele niveluri")}</th><ResourceCells value={result.lastCost} />
      <td>{format(result.buildingPop)}</td><td>{format(result.points)}</td></tr></tfoot>
  </table>;
}

export function UnitTable({ result, onChange }: {
  result: VillageEstimate; onChange: (units: Simulation["units"]) => void;
}) {
  const count = result.units.reduce((sum, u) => sum + (u.requires ? 0 : u.count), 0);
  return <table className="calc-table" aria-label={t("Unități")}>
    <thead><tr>
      <th scope="col">{t("Unitate")}</th><th scope="col" className="text-center">{t("Număr")}</th>
      <th scope="col">{t("Recrutare")}</th><th scope="col">{t("Pradă")}</th><th scope="col" title={t("Populație")}>Pop.</th>
    </tr></thead>
    <tbody>{result.units.map(u => <tr key={u.id} data-empty={!u.count || !!u.requires}>
      <RowName icon={<GameIcon unit={u.id} size={22} />} label={t(UNITS[u.id])} requires={u.requires} />
      <td><div className="calc-field mx-auto w-20" data-active={u.count > 0 && !u.requires}>
        <NumberSetting label={t(UNITS[u.id])} min={0} max={MAX_UNITS} value={u.count}
          disabled={!!u.requires} onChange={n => onChange({ [u.id]: n })} />
      </div></td>
      <td>{duration(u.seconds)}</td><td>{format(u.carry)}</td><td>{format(u.pop)}</td>
    </tr>)}</tbody>
    <tfoot><tr><th scope="row">{t("Total unități")}</th><td className="text-center">{format(count)}</td>
      <td /><td>{format(result.haul)}</td><td>{format(result.unitPop)}</td></tr></tfoot>
  </table>;
}

const groupImages: Record<keyof typeof BONUS_GROUPS, ReactNode> = {
  "Producție": <GameIcon building="wood" />, "Fermă": <GameIcon building="farm" />,
  "Pradă": <GameIcon unit="light" />, "Recrutare": <GameIcon building="barracks" />,
  "Negustori": <GameIcon building="market" />, "Magazie": <GameIcon building="storage" />,
};

function bonusImage(id: Bonus) {
  if (id === "wood" || id === "stone" || id === "iron") return <GameIcon resource={id} size={16} />;
  if (id === "barracks" || id === "stable" || id === "garage" || id === "snob") return <GameIcon building={id} size={16} />;
}

export function BonusTable({ bonuses, onChange }: {
  bonuses: Simulation["bonuses"]; onChange: (bonuses: Simulation["bonuses"]) => void;
}) {
  return <div className="gap-3 sm:columns-2">
    {(Object.keys(BONUS_GROUPS) as (keyof typeof BONUS_GROUPS)[]).map(group => <fieldset key={group} className="calc-bonuses">
      <legend className="sr-only">{t(group)}</legend>
      <h3 aria-hidden="true" className="flex items-center gap-2">{groupImages[group]}{t(group)}</h3>
      {Object.entries(BONUS_GROUPS[group]).map(([key, label]) => {
        const id = key as Bonus;
        return <label key={id} className="flex items-center gap-2">
          {bonusImage(id)}<span className="flex-1">{t(label)}</span>
          <span className="calc-field w-20" data-active={!!bonuses[id]}>
            <NumberSetting label={t(group) + " · " + t(label)} min={0} max={maxBonus(id)}
              value={bonuses[id] ?? 0} onChange={n => onChange({ [id]: n })} />
            <span className="pr-2 text-[#72572c]">%</span>
          </span>
        </label>;
      })}
    </fieldset>)}
  </div>;
}
