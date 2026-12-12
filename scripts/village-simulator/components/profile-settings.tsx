import { t, language, type Language } from "../core/calculator-language";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";
import { Textarea } from "../../../shared/ui/textarea";
import { simulateVillage, type CalculatorWorld } from "../core/building-unit-calculator";
import { exportProfile, MAX_PROFILE_NAME, type SavedProfile } from "../core/calculator-profiles";
import type { ProfileState } from "./profiles";
import { format } from "./summary";

const paths = {
  save: "M5 3h12l4 4v14H3V3h2Zm3 0v6h8V3M7 21v-8h10v8",
  copy: "M9 10a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7",
  import: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  export: "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5",
  check: "M4 12l5 5L20 6",
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}

const muted = "text-xs text-[#72572c]";
const fieldStyle = "border-solid bg-[#fffdf6] shadow-none placeholder:text-[#806638]";

function ProfileStats({ world, profile }: { world: CalculatorWorld; profile: SavedProfile }) {
  const { points, count } = useMemo(() => {
    const { points, units } = simulateVillage(world, profile.plan);
    return { points, count: units.reduce((sum, unit) => sum + (unit.requires ? 0 : unit.count), 0) };
  }, [world, profile.plan]);
  return <p className={muted + " mt-0.5 tabular-nums"}>
    {format(points)} {points === 1 ? t("punct") : t("puncte")} · {format(count)} {count === 1 ? t("unitate") : t("unități")}
  </p>;
}

type SettingsProps = Pick<ProfileState, "profiles" | "active" | "plan" | "save" | "duplicate" | "remove" | "loadCode"> & {
  world: CalculatorWorld;
  onLanguageChange: (locale: Language) => void;
  onLoad: (profile: SavedProfile) => void;
};

export function Profiles({ profiles, active, plan, save, duplicate, remove, loadCode, world, onLoad, onLanguageChange }: SettingsProps) {
  const [name, setName] = useState(active);
  const [mode, setMode] = useState<"import" | "export" | null>(null);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState({ text: "", error: false });
  const textarea = useRef<HTMLTextAreaElement>(null);
  const invalidName = name.includes(",");
  useEffect(() => { if (active) setName(active); }, [active]);
  useEffect(() => { if (mode === "import") textarea.current?.focus(); }, [mode]);

  function notify(text = "", error = false) { setNotice({ text, error }); }
  function act(action: () => string) {
    try { notify(action()); }
    catch (e) { notify(e instanceof Error ? e.message : t("Operațiunea a eșuat."), true); }
  }
  function toggle(next: typeof mode) {
    notify();
    setMode(mode === next ? null : next);
  }
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(textarea.current!.value);
      notify(t("Cod copiat."));
    } catch {
      textarea.current?.focus();
      textarea.current?.select();
      notify(t("Codul este selectat. Copiază-l cu Ctrl+C sau ⌘C."));
    }
  }

  return <section aria-label={t("Gestionare profiluri")} className="space-y-6 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-solid [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-ring">
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{t("Simularea curentă")}</h2>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" aria-expanded={mode === "import"} aria-controls="calc-transfer"
            className="aria-expanded:bg-accent" onClick={() => toggle("import")}><Icon name="import" />{t("Importă")}</Button>
          <Button size="sm" variant="ghost" aria-expanded={mode === "export"} aria-controls="calc-transfer"
            className="aria-expanded:bg-accent" onClick={() => toggle("export")}><Icon name="export" />{t("Exportă")}</Button>
        </div>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); act(() => save(name)); }}>
        <label className="min-w-0 flex-[1_1_10rem] font-bold">{t("Nume profil")}
          <Input className={fieldStyle + " mt-1.5 font-normal"} aria-label={t("Nume profil")} autoComplete="off"
            placeholder={t("Ex. Atac")} maxLength={MAX_PROFILE_NAME} value={name}
            onChange={e => { setName(e.target.value); notify(); }} />
        </label>
        <Button type="submit" disabled={!name.trim() || invalidName}><Icon name="save" />{t("Salvează")}</Button>
      </form>
      {invalidName && <p role="alert" className="text-destructive">{t("Elimină virgula din numele profilului.")}</p>}
      {mode && <div id="calc-transfer" className="space-y-2 rounded-lg bg-secondary p-3">
        <label className="block font-bold">{mode === "import" ? t("Cod de profil") : t("Codul simulării curente")}
          <Textarea ref={textarea} key={mode} className={fieldStyle + " mt-1.5 break-all font-mono text-xs font-normal"}
            spellCheck={false} readOnly={mode === "export"} onFocus={e => { if (mode === "export") e.target.select(); }}
            placeholder={mode === "import" ? t("Lipește codul din TWR sau din simulatorul original.") : ""}
            value={mode === "import" ? code : invalidName ? "" : exportProfile(name.trim() || t("Sat"), plan)}
            onChange={e => { setCode(e.target.value); notify(); }} />
        </label>
        {mode === "import"
          ? <Button size="sm" disabled={!code.trim()} onClick={() => act(() => {
              const label = loadCode(code);
              setName(label);
              setMode(null);
              setCode("");
              return language === "en" ? "Loaded “" + label + "”. Save the profile to keep it." : "Am încărcat „" + label + "”. Salvează profilul pentru a-l păstra.";
            })}>{t("Importă în simulare")}</Button>
          : <Button size="sm" disabled={invalidName} onClick={copyCode}><Icon name="copy" />{t("Copiază codul")}</Button>}
      </div>}
      {notice.text && <p role={notice.error ? "alert" : "status"} className={notice.error ? "wrap-anywhere text-destructive" : "wrap-anywhere text-primary"}>
        {notice.text}
      </p>}
    </div>

    <div>
      <h2 className="mb-2 text-base font-bold">{t("Profiluri salvate")} <span className={muted + " font-normal"}>({profiles.length})</span></h2>
      {profiles.length === 0
        ? <p className="rounded-lg bg-secondary p-4">{t("Nu ai profiluri salvate. Dă un nume simulării și apasă „Salvează”.")}</p>
        : <ul className="overflow-hidden rounded-lg border border-solid border-input bg-[#fffaf0]">
          {profiles.map(profile => {
            const current = active === profile.name;
            return <li key={profile.name} aria-current={current}
              className="flex flex-wrap items-center gap-2 border-b border-solid border-accent py-3 pr-2 pl-3 last:border-b-0 aria-[current=true]:bg-[#eaf0d8]">
              <div className="min-w-0 flex-[1_1_12rem]">
                <div className="flex items-center gap-2">
                  <strong className="truncate text-sm" title={profile.name}>{profile.name}</strong>
                  {current && <span className="inline-flex items-center gap-0.5 font-bold text-primary"><Icon name="check" />{t("Activ")}</span>}
                </div>
                <ProfileStats world={world} profile={profile} />
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button size="sm" variant="outline" className="border-solid shadow-none" aria-label={t("Încarcă") + " " + profile.name}
                  onClick={() => onLoad(profile)}>{t("Încarcă")}</Button>
                <Button size="sm" variant="ghost" aria-label={t("Duplică") + " " + profile.name} title={t("Duplică versiunea salvată")}
                  onClick={() => act(() => duplicate(profile))}><Icon name="copy" />{t("Duplică")}</Button>
                <Button size="icon" variant="ghost" title={t("Șterge") + " " + profile.name} aria-label={t("Șterge") + " " + profile.name}
                  className="size-8 text-destructive hover:bg-[#f9e1d4] hover:text-destructive"
                  onClick={() => act(() => {
                    const message = remove(profile);
                    if (message && current) setName("");
                    return message;
                  })}><Icon name="trash" /></Button>
              </div>
            </li>;
          })}
        </ul>}
      <p className={muted + " mt-2"}>{t("Profilurile sunt salvate în acest browser, pentru contul și lumea curentă.")}</p>
    </div>
    <div role="group" aria-label={t("Limbă")} className="flex items-center gap-1">
      <strong className="mr-2">{t("Limbă")}</strong>
      {(["en", "ro"] as const).map(locale => <Button key={locale} size="sm" lang={locale}
        variant={language === locale ? "secondary" : "ghost"} aria-pressed={language === locale}
        onClick={() => { notify(); onLanguageChange(locale); }}>
        {locale === "en" ? "English" : "Română"}
      </Button>)}
    </div>
  </section>;
}
