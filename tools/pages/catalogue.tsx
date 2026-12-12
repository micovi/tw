import { Button } from "../../shared/ui/button";

type Language = "en" | "ro";
export type Entry = {
  slug: string;
  name: string;
  description: Record<Language, string>;
  version: string;
  versions: string[];
  demos: string[];
  demo: boolean;
};

const repo = "https://github.com/micovi/tw";
const icons = {
  tower: "M4 3v6l2 2-1 10h14l-1-10 2-2V3h-4v3h-2V3h-4v3H8V3H4ZM6 11h12M10 21v-4a2 2 0 0 1 4 0v4",
  open: "M6 18 18 6M6 6h12v12",
  play: "M6 4v16l13-8Z",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={icons[name]} /></svg>;
}

function Script({ entry, lang }: { entry: Entry; lang: Language }) {
  const { name, slug, description, version, versions, demo } = entry;
  const ro = lang === "ro";
  const prefix = ro ? "../" : "./";
  const file = slug + ".js";
  const release = repo + "/releases/tag/" + slug + "-v" + version;
  const manual = repo + "/blob/main/scripts/" + slug + (ro ? "/README.ro.md" : "/README.md");
  return <article id={slug}>
    <div className="flex flex-wrap items-baseline gap-3">
      <h2>{name}</h2>
      <a className="version" href={release}>v{version}</a>
    </div>
    <p className="description">{description[lang]}</p>
    <div className="flex flex-wrap gap-3 actions">
      {demo && <Button asChild size="lg"><a data-demo="" href={prefix + slug + "-demo.html"}>
        <Icon name="play" />{ro ? "Încearcă demo-ul" : "Try demo"}
      </a></Button>}
      <Button asChild size="lg" variant="outline"><a data-download="" href={prefix + file} download={file}>
        <Icon name="download" />{ro ? "Descarcă .js" : "Download .js"}
      </a></Button>
    </div>
    <div data-links="">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={slug + "-url"}>{ro ? "Link direct la script" : "Direct script link"}</label>
        <select aria-label={ro ? "Versiune" : "Version"} defaultValue={prefix + file}>
          <option value={prefix + file}>{ro ? "Ultima versiune" : "Latest version"}</option>
          {versions.map(v => <option key={v} data-version={v} data-demo={entry.demos.includes(v)} value={prefix + "releases/" + slug + "/" + v + "/" + file}>v{v}</option>)}
        </select>
      </div>
      <div className="url">
        <textarea rows={1} id={slug + "-url"} readOnly spellCheck={false} value={"https://micovi.github.io/tw/" + file} />
        <Button type="button" variant="secondary"><Icon name="copy" />{ro ? "Copiază" : "Copy"}</Button>
      </div>
      <span role="status" aria-live="polite" />
    </div>
    <nav className="resources" aria-label={name}>
      <a href={manual}>{ro ? "Ghid" : "Guide"}</a>
      <a data-release="" href={release}>{ro ? "Fișierele versiunii" : "Release files"}</a>
      <a data-hash="" href={prefix + file + ".sha256"} download>{ro ? "Sumă SHA-256" : "SHA-256"}</a>
    </nav>
  </article>;
}

export function Catalogue({ entries, lang }: { entries: Entry[]; lang: Language }) {
  const ro = lang === "ro";
  const title = ro ? "Scripturi pentru Triburile" : "Tribal Wars scripts";
  const prefix = ro ? "../" : "./";
  return <html lang={lang}>
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title + " · micovi"}</title>
      <link rel="stylesheet" href={prefix + "site.css?v=2"} />
      <link rel="alternate" hrefLang="ro" href={prefix + "ro/"} />
      <link rel="alternate" hrefLang="en" href={prefix} />
      <script src={prefix + "site.js?v=2"} defer />
    </head>
    <body>
      <header>
        <a className="brand" href={repo}><Icon name="tower" />micovi<span>/</span>tw</a>
        <nav aria-label={ro ? "Limbă" : "Language"}>
          <a lang="en" href={prefix} aria-current={ro ? undefined : "page"}>EN</a>
          <a lang="ro" href={prefix + "ro/"} aria-current={ro ? "page" : undefined}>RO</a>
        </nav>
      </header>
      <main>
        <h1>{title}</h1>
        {entries.map(entry => <Script key={entry.slug} entry={entry} lang={lang} />)}
        <aside>
          <Icon name="info" />
          <p>{ro ? "Demo-ul folosește date fictive. Scriptul nu are încă aprobare pentru utilizare în joc. " :
            "The demo uses sample data. This script has no approval for in-game use yet. "}
            <a href={ro ? "https://www.triburile.ro/page/rules" : "https://www.tribalwars.net/page/rules"}>
              {ro ? "Regulamentul jocului" : "Game rules"}
            </a>
          </p>
        </aside>
      </main>
      <footer>
        <span>{ro ? "Proiect independent" : "Independent project"}</span>
        <a href={repo}>GitHub <Icon name="open" /></a>
      </footer>
    </body>
  </html>;
}
