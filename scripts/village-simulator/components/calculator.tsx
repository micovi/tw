import { language, setLanguage, t } from "../core/calculator-language";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../../shared/ui/button";
import { Simulator } from "./simulator";
import { buildingLevels, type CalculatorWorld } from "../core/building-unit-calculator";
import { loadCalculatorWorld, unitPrices } from "../core/calculator-world";
import { detectCaptcha } from "../../../shared/captcha-detector";

declare const game_data: {
  player: { id: string | number; sitter?: number };
  village: { id: string | number; buildings?: Record<string, unknown> };
};
declare const TribalWars: {
  get(screen: string, query: Record<string, string>, success: (data: Parameters<typeof unitPrices>[0]) => void, failure: () => void): void;
};

function getPrices() {
  return new Promise<ReturnType<typeof unitPrices>>((resolve, reject) => {
    const timeout = setTimeout(() => resolve({}), 10_000);
    const finish = (data: Parameters<typeof unitPrices>[0]) => {
      clearTimeout(timeout);
      resolve(unitPrices(data));
    };
    try { TribalWars.get("api", { ajax: "data", screen: "unit_info" }, finish, () => finish({})); }
    catch (e) { clearTimeout(timeout); reject(e); }
  });
}

export function Calculator() {
  const [locale, setLocale] = useState(language);
  const dialog = useRef<HTMLDialogElement>(null);
  const [world, setWorld] = useState<CalculatorWorld>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    dialog.current?.showModal();
    const open = () => { if (!dialog.current?.open) dialog.current?.showModal(); };
    document.addEventListener("twr:calculator-reopen", open);
    return () => document.removeEventListener("twr:calculator-reopen", open);
  }, []);
  useEffect(() => {
    if (detectCaptcha().found) {
      setError(t("Rezolvă verificarea jocului înainte de a deschide calculatorul."));
      return;
    }
    setError("");
    void loadCalculatorWorld(getPrices).then(setWorld).catch(e =>
      setError(e instanceof Error ? e.message : t("Datele lumii sunt indisponibile.")));
  }, [attempt]);

  const village = game_data.village;
  const closeButton = <Button variant="outline" size="sm" className="shrink-0" onClick={() => dialog.current?.close()}>{t("Închide")}</Button>;
  return <dialog ref={dialog} lang={locale} aria-label={t("Calculator clădiri și unități")}
    className="fixed inset-0 m-auto h-[60vh] w-[980px] max-w-[90vw] overflow-hidden rounded-xl border border-input bg-background text-left text-secondary-foreground shadow-xl backdrop:bg-black/50 open:flex open:flex-col"
    onKeyDown={event => event.stopPropagation()} onKeyUp={event => event.stopPropagation()}>
    {world
      ? <Simulator world={world} player={String(game_data.player.id)} current={buildingLevels(world, village.buildings ?? "min")}
          closeButton={closeButton} onLanguageChange={next => { setLanguage(next); setLocale(next); }} />
      : <div className="flex items-start justify-between gap-3 p-4">
          {error ? <div role="alert" className="space-y-2">
            <p>{error}</p><Button size="sm" onClick={() => setAttempt(n => n + 1)}>{t("Reîncearcă")}</Button>
          </div> : <p role="status">{t("Încarc datele lumii…")}</p>}
          {closeButton}
        </div>}
  </dialog>;
}
