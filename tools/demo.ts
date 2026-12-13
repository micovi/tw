import { metadata, prices, responses } from "../scripts/village-simulator/tests/fixtures";

import { sample, options } from "../scripts/scavenge-optimizer/tests/fixtures";

const demos = [
  {slug: "village-simulator", title: "Village Simulator", event: "twr:calculator-reopen", button: "Open simulator"},
  {slug: "scavenge-optimizer", title: "Scavenge Optimizer", event: "tw:scavenge-open", button: "Open optimizer"},
];
for (const demo of demos) await buildDemo(demo);

async function buildDemo({slug, title, event, button}: typeof demos[number]) {
  const scavenging = slug === "scavenge-optimizer";
  // Keep the demo self-contained. No live game endpoint, account or remote code.
  const js = await Bun.file("dist/" + slug + ".js").text();
  const html = `<!doctype html>
<html lang="en" data-demo="${slug}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
  <title>${title} · Demo</title>
  <style>
    body { background:#e2c89b; color:#3e2a00; font:16px Arial; margin:0 }
    main { text-align:center; padding:2vh 1rem }
    button { padding:.75rem; cursor:pointer }
    footer { position:fixed; bottom:3vh; text-align:center; width:100% }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <button id="open">${button}</button>
  </main>
  ${scavenging ? '<table hidden class="candidate-squad-widget"><tr>' + Object.entries(sample).map(([id,count]) =>
    '<td><input class="unitsInput" name="'+id+'"><a class="units-entry-all">('+count+')</a></td>').join("") + '</tr></table>' : ""}
  <footer>Demo · Synthetic data</footer>
  <script>
    const game_data = window.game_data = ${JSON.stringify(metadata("en_DK"))};
    ${scavenging ? "window.ScavengeScreen = { village: { options: (" + options.toString() + ")() } };" : `
    window.TribalWars = { get(screen, query, done) { done({ unit_data: ${JSON.stringify(prices)} }); } };
    const fixtures = ${JSON.stringify(responses)};
    window.fetch = async path => {
      const xml = fixtures[path.split("=")[1]];
      return new Response(xml || "", { status: xml ? 200 : 404 });
    };
    `}
    document.querySelector("#open").addEventListener("click", () => {
      document.dispatchEvent(new Event("${event}"));
    });
  </script>
  <script>
${js.replace(/<\/script/gi, "<\\/script")}
  </script>
</body>
</html>\n`;
  await Bun.write("dist/" + slug + "-demo.html", html);
}
