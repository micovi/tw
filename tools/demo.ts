import { metadata, prices, responses } from "../scripts/village-simulator/tests/fixtures";

import { types, type Unit } from "../scripts/scavenge-optimizer/screen";
import { sample, options } from "../scripts/scavenge-optimizer/tests/fixtures";

const demos = [
  {slug: "village-simulator", title: "Village Simulator", event: "twr:calculator-reopen", button: "Open simulator"},
  {slug: "scavenge-optimizer", title: "Kairos · Scavenge Optimizer", event: "tw:scavenge-open", button: "Show optimizer"},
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
    footer { text-align:center; padding:16px; font-size:13px }
    ${scavenging ? `
    body { max-width:920px; padding:16px; margin:auto; background:#e4cca1; font:14px Arial,sans-serif; }
    main { padding:0; text-align:left; }
    h1 { font:600 24px Georgia,serif; margin:0 0 12px; }
    .preview { padding:16px; background:#fff5da; border:1px solid #b7975a; }
    .preview-top { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
    .preview:has(#tw-scavenge-optimizer:not([hidden])) .preview-top { display:none; }
    .preview-top button { border:1px solid #77501b; border-radius:3px; color:#fff9ec; background:#795019; padding:5px 9px; }
    .candidate-squad-widget { width:100%; table-layout:fixed; border-spacing:0; font-size:12px; }
    .candidate-squad-widget caption { font-weight:bold; text-align:left; margin-bottom:5px; }
    .candidate-squad-widget tr { display:grid; grid-template-columns:repeat(8,1fr); gap:5px; }
    .candidate-squad-widget td { min-width:0; }
    .candidate-squad-widget input { display:block; box-sizing:border-box; width:100%; text-align:center;
      padding:4px 2px; margin-top:4px; background:#fffdf6; border:1px solid #bca371; border-radius:3px; }
    @media (max-width:820px) { .candidate-squad-widget tr { grid-template-columns:repeat(4,1fr); } }
    @media (max-width:440px) { .candidate-squad-widget label { font-size:10px; } }
    .options { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
    .scavenge-option { background:#f4e4bc; border:1px solid #c1a264; text-align:center; padding:12px 0 0; min-width:0; }
    @media (max-width:620px) { body { padding:4px; } .preview { padding:5px; } .options { grid-template-columns:repeat(2,1fr); } }
    ` : "footer {position:fixed; inset:auto 0 3vh}"}
  </style>
</head>
<body>
  <main>${scavenging ? `<h1>Rally point · Scavenging</h1>
    <div class="preview">
    <div class="preview-top"><b>Scavenging options</b><button id="open">${button}</button></div>` :
    `<h1>${title}</h1><button id="open">${button}</button>`}
  ${scavenging ? '<table class="candidate-squad-widget"><caption>Selected troops</caption><tr>' + Object.entries(sample).map(([id,count]) =>
    '<td><label>'+types[id as Unit][0]+'<input class="unitsInput" inputmode="numeric" name="'+id+'" placeholder="0"></label><a hidden class="units-entry-all">('+count+')</a></td>').join("") + '</tr></table>' : ""}
  ${scavenging ? '<div class="options">' + Object.values(options()).map(o =>
    '<div class="scavenge-option" data-option-id="'+o.base.id+'"><strong>Option ' + ["I","II","III","IV"][o.base.id - 1] + '</strong></div>').join("") + '</div></div>' : ""}
  </main>
  <footer>${title} · Demo</footer>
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
      ${scavenging ? 'document.getElementById("tw-scavenge-optimizer")' : "document"}.dispatchEvent(new Event("${event}"));
    });
  </script>
  <script>
${js.replace(/<\/script/gi, "<\\/script")}
  </script>
</body>
</html>\n`;
  await Bun.write("dist/" + slug + "-demo.html", html);
}
