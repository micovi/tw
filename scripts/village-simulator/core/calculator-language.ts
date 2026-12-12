export type Language = "en" | "ro";
const preference = "twr.calculator.language";
const locales = { en: "en-US", ro: "ro-RO" } as const;

export function detectLanguage(locale?: string, htmlLang?: string, market?: string): Language {
  const hint = locale || htmlLang || market || "";
  return /^ro(?:[-_]|$)/i.test(hint) ? "ro" : "en";
}

function initialLanguage(): Language {
  if (typeof document === "undefined") return "ro";
  try {
    const saved = localStorage.getItem(preference);
    if (saved === "en" || saved === "ro") return saved;
  } catch { /* Preferences can be disabled. */ }
  const game = (window as Window & { game_data?: { locale?: string; market?: string } }).game_data;
  return detectLanguage(game?.locale, document.documentElement.lang, game?.market ||
    (location.hostname.endsWith(".triburile.ro") ? "ro" : "en"));
}

export let language = initialLanguage();
export function setLanguage(next: Language) {
  language = next;
  try { localStorage.setItem(preference, next); } catch { /* Use the selection for this page only. */ }
}
const numbers = { en: new Intl.NumberFormat(locales.en), ro: new Intl.NumberFormat(locales.ro) };
export const format = (n: number) => numbers[language].format(n);

// Keep internal identifiers, user-entered names and the profile wire format unchanged.
const english = {
  "Sediu": "Headquarters", "Cazarmă": "Barracks", "Grajd": "Stable", "Atelier": "Workshop",
  "Biserică": "Church", "Prima biserică": "First church", "Turn de veghe": "Watchtower",
  "Academie": "Academy", "Fierărie": "Smithy", "Piața centrală": "Rally point", "Statuie": "Statue",
  "Târg": "Market", "Tăietori de lemne": "Timber camp", "Mină de argilă": "Clay pit",
  "Mină de fier": "Iron mine", "Fermă": "Farm", "Magazie": "Warehouse", "Ascunzătoare": "Hiding place", "Zid": "Wall",
  "Lăncier": "Spear fighter", "Spadasin": "Swordsman", "Luptător cu topor": "Axeman", "Arcaș": "Archer",
  "Spion": "Scout", "Cavalerie ușoară": "Light cavalry", "Arcaș călare": "Mounted archer", "Cavalerie grea": "Heavy cavalry",
  "Berbec": "Ram", "Catapultă": "Catapult", "Paladin": "Paladin", "Nobil": "Nobleman", "Miliție": "Militia",
  "Producție": "Production", "Lemn": "Wood", "Argilă": "Clay", "Fier": "Iron",
  "Sat": "Village", "Steag": "Flag", "Inventar": "Inventory", "Pradă": "Haul", "Recrutare": "Recruitment",
  "Negustori": "Merchants", "Clădiri": "Buildings", "Unități": "Units", "Bonusuri": "Bonuses",
  "Clădire": "Building", "Nivel": "Level", "Populație": "Population", "Puncte": "Points",
  "Ultimele niveluri": "Last levels", "Unitate": "Unit", "Număr": "Count", "Total unități": "Total units",
  "Necesită": "Requires", "Crește nivelul": "Increase level", "Scade nivelul": "Decrease level",
  "Viteza lumii": "World speed", "Rezultate": "Results", "Puncte sat": "Village points",
  "Locuri lipsă": "Over capacity", "Locuri libere": "Free population", "Resurse": "Resources",
  "Costuri indisponibile pentru": "Costs unavailable for", "Recrutare în paralel": "Parallel recruitment",
  "Excluse din calcul din cauza cerințelor neîndeplinite": "Excluded due to unmet requirements",
  "Simulare": "Simulation", "Profiluri și setări": "Profiles and settings", "Gestionare profiluri": "Manage profiles",
  "Simularea curentă": "Current simulation", "Importă": "Import", "Exportă": "Export", "Nume profil": "Profile name",
  "Ex. Atac": "e.g. Offense", "Salvează": "Save", "Cod de profil": "Profile code",
  "Codul simulării curente": "Current simulation code", "Importă în simulare": "Import into simulation",
  "Lipește codul din TWR sau din simulatorul original.": "Paste a code from TWR or the original simulator.",
  "Elimină virgula din numele profilului.": "Remove the comma from the profile name.",
  "Copiază codul": "Copy code", "Profiluri salvate": "Saved profiles", "Activ": "Active",
  "Încarcă": "Load", "Duplică": "Duplicate", "Duplică versiunea salvată": "Duplicate the saved version", "Șterge": "Delete",
  "Profilurile sunt salvate în acest browser, pentru contul și lumea curentă.": "Profiles are saved in this browser for the current account and world.",
  "Nu ai profiluri salvate. Dă un nume simulării și apasă „Salvează”.": "No saved profiles. Name your simulation and click Save.",
  "Operațiunea a eșuat.": "The operation failed.", "Cod copiat.": "Code copied.",
  "Codul este selectat. Copiază-l cu Ctrl+C sau ⌘C.": "Code selected. Press Ctrl+C or ⌘C to copy it.",
  "punct": "point", "puncte": "points", "unitate": "unit", "unități": "units", "copie": "copy",
  "Profil salvat": "Profile saved", "Profil șters.": "Profile deleted.",
  "Profilul s-a schimbat în altă filă. Redeschide calculatorul.": "This profile changed in another tab. Reopen the simulator.",
  "Alege un nume de maximum 80 de caractere, fără virgulă.": "Choose a name of up to 80 characters without commas.",
  "Cod de profil invalid. Verifică dacă l-ai copiat integral.": "Invalid profile code. Make sure you copied the whole code.",
  "Configurația lumii nu este disponibilă.": "World configuration is unavailable.",
  "Viteza lumii este invalidă.": "Invalid world speed.",
  "Nu am putut citi clădirile și unitățile lumii.": "Could not read the buildings and units for this world.",
  "Valoare lipsă sau invalidă pentru": "Missing or invalid value for", "Nivel invalid pentru": "Invalid level for",
  "Jocul nu a trimis configurația": "The game did not return the configuration",
  "Rezolvă verificarea jocului înainte de a deschide calculatorul.": "Complete the game verification before opening the simulator.",
  "Datele lumii sunt indisponibile.": "World data is unavailable.", "Închide": "Close",
  "Calculator clădiri și unități": "Village Simulator", "Reîncearcă": "Retry", "Încarc datele lumii…": "Loading world data…",
  "Limbă": "Language",
} as const;

export type Message = keyof typeof english;
export function t(key: Message) {
  return language === "ro" ? key : english[key];
}
