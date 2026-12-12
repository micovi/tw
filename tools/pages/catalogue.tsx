import { Button } from "../../shared/ui/button";

export type Entry = {
  slug: string;
  name: string;
  description: string;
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
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={icons[name]} /></svg>;
}

function Script({ entry }: { entry: Entry }) {
  const { name, slug, description, version, versions, demo } = entry;
  const file = slug + ".js";
  const release = repo + "/releases/tag/" + slug + "-v" + version;
  const manual = repo + "/blob/main/scripts/" + slug + "/README.md";
  return <article id={slug}>
    <div className="flex flex-wrap items-baseline gap-3">
      <h2>{name}</h2>
      <a data-release="" className="version" href={release}>v{version}</a>
    </div>
    <p className="description">{description}</p>
    <div data-links="">
      <div className="flex items-center justify-between gap-2">
        <h3>jQuery command</h3>
        <select aria-label="Version" defaultValue={"./" + file}>
          <option value={"./" + file}>Latest version</option>
          {versions.map(v => <option key={v} data-version={v} data-demo={entry.demos.includes(v)} value={"./releases/" + slug + "/" + v + "/" + file}>v{v}</option>)}
        </select>
      </div>
      <code tabIndex={0}>$.getScript("<span data-url="">{"https://micovi.github.io/tw/" + file}</span>");</code>
      <div className="flex flex-wrap gap-3 actions">
        <Button type="button" data-copy="command" size="lg">
          <Icon name="copy" />Copy command
        </Button>
        <Button type="button" data-copy="url" size="lg" variant="outline">
          <Icon name="link" />Copy link
        </Button>
        {demo && <Button asChild size="lg" variant="ghost"><a data-demo="" href={"./" + slug + "-demo.html"}>
          <Icon name="play" />Try demo
        </a></Button>}
      </div>
      <span role="status" aria-live="polite" />
    </div>
    <nav className="resources" aria-label={name}>
      <a data-direct="" href={"./" + file}>Direct link</a>
      <a href={manual}>Guide</a>
      <a data-hash="" href={"./" + file + ".sha256"} download>SHA-256</a>
    </nav>
  </article>;
}

export function Catalogue({ entries }: { entries: Entry[] }) {
  const title = "Tribal Wars scripts";
  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title + " · micovi"}</title>
      <link rel="stylesheet" href="./site.css?v=4" />
      <script src="./site.js?v=4" defer />
    </head>
    <body>
      <header>
        <a className="brand" href={repo}><Icon name="tower" />micovi<span>/</span>tw</a>
      </header>
      <main>
        <h1>{title}</h1>
        {entries.map(entry => <Script key={entry.slug} entry={entry} />)}
        <aside>
          <Icon name="info" />
          <p>The demo uses sample data. This script has no approval for in-game use yet.{" "}
            <a href="https://www.tribalwars.net/page/rules">
              Game rules
            </a>
          </p>
        </aside>
      </main>
      <footer>
        <span>Independent project</span>
        <a href={repo}>GitHub <Icon name="open" /></a>
      </footer>
    </body>
  </html>;
}
