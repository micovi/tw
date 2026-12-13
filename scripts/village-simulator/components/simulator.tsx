import { useState, type ReactNode } from "react";
import { GameGraphics, GameIcon } from "../../../shared/game-icon";
import { BonusTable, BuildingTable, UnitTable } from "./tables";
import { Button } from "../../../shared/ui/button";
import { simulateVillage, type CalculatorWorld, type Levels } from "../core/building-unit-calculator";
import { ProfileTabs, useProfiles } from "./profiles";
import { Profiles } from "./profile-settings";
import { Summary } from "./summary";

const views = ["Buildings", "Units", "Bonuses"] as const;
const icons = {
  "Buildings": <GameIcon building="main" />, "Units": <GameIcon unit="spear" />, "Bonuses": <GameIcon building="statue" />,
};

export function Simulator({ world, player, current, closeButton }: {
  world: CalculatorWorld; player: string; current: Levels; closeButton: ReactNode;
}) {
  const [section, setSection] = useState<typeof views[number]>("Buildings");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const view = settingsOpen ? "Settings" : section;
  const state = useProfiles(world, player, current);
  const { plan, setPlan } = state;
  const result = simulateVillage(world, plan);
  return <GameGraphics>
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-solid border-input px-4">
      <ProfileTabs profiles={state.profiles} active={state.active} settingsOpen={settingsOpen}
        onSelect={tab => {
          setSettingsOpen(tab === "Settings");
          if (typeof tab !== "string" && (!settingsOpen || tab.name !== state.active)) state.select(tab);
        }} />
      <div className="shrink-0 py-1">{closeButton}</div>
    </header>
    {!settingsOpen && <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-solid border-input bg-secondary px-4 py-2">
      {views.map(v => <Button key={v} size="sm" variant={section === v ? "default" : "ghost"}
        aria-pressed={section === v} onClick={() => setSection(v)}>{icons[v]}{v}</Button>)}
      <span className="ml-auto text-[#72572c]">World speed × {world.speed}</span>
    </div>}
    <div id="calc-plan" role="tabpanel" aria-label={settingsOpen ? "Settings" : state.active || "Simulation"}
      className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-3 lg:grid-cols-[minmax(0,1fr)_336px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <div key={view} className={view === "Buildings" || view === "Units" ? "calc-scroll calc-ledger" : "calc-scroll"}
        onFocus={event => {
          if (event.target instanceof HTMLInputElement && event.target.type === "number") event.target.select();
        }}>
        {view === "Buildings" && <BuildingTable result={result}
          onChange={levels => setPlan({ ...plan, levels: { ...plan.levels, ...levels } })} />}
        {view === "Units" && <UnitTable result={result}
          onChange={units => setPlan({ ...plan, units: { ...plan.units, ...units } })} />}
        {view === "Bonuses" && <BonusTable bonuses={plan.bonuses}
          onChange={bonuses => setPlan({ ...plan, bonuses: { ...plan.bonuses, ...bonuses } })} />}
        {view === "Settings" && <Profiles {...state} world={world} onLoad={profile => {
          state.select(profile);
          setSettingsOpen(false);
        }} />}
      </div>
      <div className="calc-scroll"><Summary result={result} /></div>
    </div>
  </GameGraphics>;
}
