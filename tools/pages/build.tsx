import { renderToStaticMarkup } from "react-dom/server";
import { mkdir, mkdtemp } from "node:fs/promises";
import { allReleases, fetchFiles, versionsFor } from "./releases";
import { Catalogue, type Entry } from "./catalogue";

await mkdir("dist", { recursive: true });
const out = await mkdtemp("dist/pages-");
const releases = allReleases();
const entries: Entry[] = [];
const manifests = Array.from(new Bun.Glob("*/script.json").scanSync({cwd: "scripts"})).sort();

for (const manifest of manifests) {
  const slug = manifest.split("/")[0];
  const info = await Bun.file("scripts/" + manifest).json();
  const versions = versionsFor(slug, releases);
  if (!versions.length) continue;
  // Keep archived files at their pinned URLs without listing them in the catalogue.
  const listed = versions.filter(r => !info.archivedVersions?.includes(r.version));
  const latest = listed[0];
  const demos: string[] = [];
  for (const release of versions) {
    const files = fetchFiles(slug, release);
    if (files.has(slug + "-demo.html")) demos.push(release.version);
    for (const [file, bytes] of files) {
      await Bun.write(out + "/releases/" + slug + "/" + release.version + "/" + file, bytes);
      if (latest === release) await Bun.write(out + "/" + file, bytes);
    }
    if (latest === release) entries.push({
      slug, name: info.name, description: info.description, version: latest.version,
      demo: files.has(slug + "-demo.html"), demos, versions: listed.map(v => v.version),
    });
  }
}
if (!entries.length) throw Error("No published scripts");
const css = Bun.spawnSync(["bun", "x", "--no-install", "tailwindcss", "-i", "tools/pages/site.css", "--minify"]);
if (css.exitCode !== 0 || !css.stdout.length) throw Error(css.stderr.toString());
await Bun.write(out + "/site.css", css.stdout);
await Bun.write(out + "/site.js", Bun.file("tools/pages/site.js"));
const html = renderToStaticMarkup(<Catalogue entries={entries} />);
await Bun.write(out + "/index.html", "<!doctype html>" + html);
// Redirect previously shared catalogue links.
await Bun.write(out + "/ro/index.html", '<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=../"><title>Tribal Wars scripts</title><a href="../">Tribal Wars scripts</a></html>');
await Bun.write(out + "/.nojekyll", "");
console.log(out);
if (process.env.GITHUB_OUTPUT) {
  const { appendFile } = await import("node:fs/promises");
  await appendFile(process.env.GITHUB_OUTPUT, "directory=" + out + "\n");
}
