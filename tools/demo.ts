import { metadata, prices, responses } from "../scripts/village-simulator/tests/fixtures";

// Keep the demo self-contained. No live game endpoint, account or remote code.
const js = await Bun.file("dist/village-simulator.js").text();
const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
  <title>Village Simulator · Demo</title>
  <style>
    body { background:#e2c89b; color:#3e2a00; font:16px Arial; margin:0 }
    main { text-align:center; padding:2vh 1rem }
    button { padding:.75rem; cursor:pointer }
    footer { position:fixed; bottom:3vh; text-align:center; width:100% }
  </style>
</head>
<body>
  <main>
    <h1>Village Simulator</h1>
    <button id="open">Open simulator / Deschide calculatorul</button>
  </main>
  <footer>Demo · Synthetic data / Date fictive</footer>
  <script>
    const locale = /^ro/i.test(navigator.language) ? "ro_RO" : "en_DK";
    const game_data = window.game_data = { ...${JSON.stringify(metadata("en_DK"))}, locale };
    window.TribalWars = { get(screen, query, done) { done({ unit_data: ${JSON.stringify(prices)} }); } };
    const fixtures = ${JSON.stringify(responses)};
    window.fetch = async path => {
      const xml = fixtures[path.split("=")[1]];
      return new Response(xml || "", { status: xml ? 200 : 404 });
    };
    document.querySelector("#open").addEventListener("click", () => {
      document.dispatchEvent(new Event("twr:calculator-reopen"));
    });
  </script>
  <script>
${js.replace(/<\/script/gi, "<\\/script")}
  </script>
</body>
</html>\n`;
await Bun.write("dist/village-simulator-demo.html", html);
