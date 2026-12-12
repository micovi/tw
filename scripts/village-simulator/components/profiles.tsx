import { t, language } from "../core/calculator-language";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { copyName, exportProfile, importProfile, profileName, readProfiles, type SavedProfile } from "../core/calculator-profiles";
import type { CalculatorWorld, Simulation, Levels } from "../core/building-unit-calculator";

export function useProfiles(world: CalculatorWorld, player: string, current: Levels) {
  const key = "twr.calculator.profiles.v1." + player;
  const [profiles, setProfiles] = useState(() => readProfiles(key, world));
  const latest = profiles[profiles.length - 1];
  const [active, setActive] = useState(latest?.name ?? "");
  const [plan, setPlan] = useState<Simulation>(() => latest?.plan ?? { levels: current, units: {}, bonuses: {} });

  function select(profile?: SavedProfile) {
    setActive(profile?.name ?? "");
    if (profile) setPlan(profile.plan);
  }

  // The dialog stays mounted when closed. Another game tab may have saved a profile.
  useEffect(() => {
    function restore() {
      const list = readProfiles(key, world);
      setProfiles(list);
      select(list[list.length - 1]);
    }
    document.addEventListener("twr:calculator-reopen", restore);
    return () => document.removeEventListener("twr:calculator-reopen", restore);
  }, [key, world]);

  function persist(list: SavedProfile[]) {
    localStorage.setItem(key, JSON.stringify(list.map(p => p.code)));
    setProfiles(list);
  }
  function save(input: string) {
    const name = profileName(input);
    const list = readProfiles(key, world);
    const others = list.filter(p => p.name !== name);
    if (others.length !== list.length && !confirm(language === "en" ? "Replace profile “" + name + "”?" : "Înlocuiești profilul „" + name + "”?")) return "";
    const saved = { name, plan, code: exportProfile(name, plan) };
    persist([...others, saved]);
    select(saved);
    return t("Profil salvat") + " · " + name;
  }
  function remove(profile: SavedProfile) {
    if (!confirm(language === "en" ? "Delete profile “" + profile.name + "”?" : "Ștergi profilul „" + profile.name + "”?")) return "";
    const list = readProfiles(key, world).filter(p => p.code !== profile.code);
    persist(list);
    if (active === profile.name) select(list[list.length - 1]);
    return t("Profil șters.");
  }
  function duplicate(profile: SavedProfile) {
    const list = readProfiles(key, world);
    const source = list.find(p => p.code === profile.code);
    if (!source) throw Error(t("Profilul s-a schimbat în altă filă. Redeschide calculatorul."));
    const name = copyName(source.name, list);
    // Preserve the saved payload verbatim, including older formats and pre-normalized levels.
    const code = name + source.code.slice(source.code.lastIndexOf(","));
    persist([...list, { name, plan: source.plan, code }]);
    return language === "en" ? "Created profile “" + name + "”." : "Am creat profilul „" + name + "”.";
  }
  function loadCode(text: string) {
    const imported = importProfile(text, world);
    setActive("");
    setPlan(imported.plan);
    return imported.name;
  }
  return { profiles, active, plan, setPlan, select, save, duplicate, remove, loadCode };
}

export type ProfileState = ReturnType<typeof useProfiles>;
type ProfileTab = SavedProfile | "Simulare" | "Settings";

export function ProfileTabs({ profiles, active, settingsOpen, onSelect }: {
  profiles: SavedProfile[]; active: string; settingsOpen: boolean; onSelect: (tab: ProfileTab) => void;
}) {
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selected.current?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [active, profiles, settingsOpen]);
  // An unsaved simulation needs its own way back from Settings.
  const tabs: ProfileTab[] = [...profiles];
  if (!active) tabs.push("Simulare");
  tabs.push("Settings");
  const count = tabs.length;
  const selectedIndex = tabs.findIndex(tab => typeof tab === "string"
    ? tab === (settingsOpen ? "Settings" : "Simulare")
    : !settingsOpen && tab.name === active);
  return <div role="tablist" aria-label={t("Profiluri și setări")} className="flex min-w-0 gap-1 self-end overflow-x-auto pt-1">
    {tabs.map((tab, i) => {
      const current = i === selectedIndex;
      const label = typeof tab === "string" ? (tab === "Simulare" ? t(tab) : tab) : tab.name;
      return <Button key={typeof tab === "string" ? tab : "profile-" + tab.name} size="sm" variant="ghost" role="tab" ref={current ? selected : undefined}
        aria-selected={current} aria-controls="calc-plan" title={label}
        tabIndex={i === Math.max(0, selectedIndex) ? 0 : -1}
        className="shrink-0 rounded-b-none border-b-2 border-solid border-transparent aria-selected:border-primary aria-selected:bg-secondary aria-selected:font-bold aria-selected:text-primary"
        onClick={() => onSelect(tab)}
        onKeyDown={event => {
          const index = { ArrowRight: (i + 1) % count, ArrowLeft: (i + count - 1) % count, Home: 0, End: count - 1 }[event.key];
          if (index === undefined) return;
          event.preventDefault();
          const target = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index];
          target?.focus();
          target?.click();
        }}>
        <span className="max-w-48 truncate">{label}</span>
      </Button>;
    })}
  </div>;
}
