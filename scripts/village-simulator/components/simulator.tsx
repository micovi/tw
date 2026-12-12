import { t, type Language } from "../core/calculator-language";
import { useState, type ReactNode } from "react";
import { GameGraphics, GameIcon } from "./game-icon";
import { BonusTable, BuildingTable, UnitTable } from "./tables";
import { Button } from "../../../shared/ui/button";
import { simulateVillage, type CalculatorWorld, type Levels } from "../core/building-unit-calculator";
import { ProfileTabs, useProfiles } from "./profiles";
import { Profiles } from "./profile-settings";
import { Summary } from "./summary";

const views = ["Clădiri", "Unități", "Bonusuri"] as const;
const icons = {
  "Clădiri": <GameIcon building="main" />, "Unități": <GameIcon unit="spear" />, "Bonusuri": <GameIcon building="statue" />,
};

export function Simulator({ world, player, current, closeButton, onLanguageChange }: {
  world: CalculatorWorld; player: string; current: Levels; closeButton: ReactNode; onLanguageChange: (locale: Language) => void;
}) {
  const [section, setSection] = useState<typeof views[number]>("Clădiri");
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
        aria-pressed={section === v} onClick={() => setSection(v)}>{icons[v]}{t(v)}</Button>)}
      <span className="ml-auto text-[#72572c]">{t("Viteza lumii")} × {world.speed}</span>
    </div>}
    <div id="calc-plan" role="tabpanel" aria-label={settingsOpen ? "Settings" : state.active || t("Simulare")}
      className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-3 lg:grid-cols-[minmax(0,1fr)_336px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <div key={view} className={view === "Clădiri" || view === "Unități" ? "calc-scroll calc-ledger" : "calc-scroll"}
        onFocus={event => {
          if (event.target instanceof HTMLInputElement && event.target.type === "number") event.target.select();
        }}>
        {view === "Clădiri" && <BuildingTable result={result}
          onChange={levels => setPlan({ ...plan, levels: { ...plan.levels, ...levels } })} />}
        {view === "Unități" && <UnitTable result={result}
          onChange={units => setPlan({ ...plan, units: { ...plan.units, ...units } })} />}
        {view === "Bonusuri" && <BonusTable bonuses={plan.bonuses}
          onChange={bonuses => setPlan({ ...plan, bonuses: { ...plan.bonuses, ...bonuses } })} />}
        {view === "Settings" && <Profiles {...state} onLanguageChange={onLanguageChange} world={world} onLoad={profile => {
          state.select(profile);
          setSettingsOpen(false);
        }} />}
      </div>
      <div className="calc-scroll"><Summary result={result} /></div>
    </div>
  </GameGraphics>;
}
