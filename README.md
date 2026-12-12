# Tribal Wars scripts

[Română](README.ro.md) · [Releases](https://github.com/micovi/tw/releases)

An independent collection of tools for planning villages in Tribal Wars. Each script has its own source, documentation and version.

| Script | What you can do | Languages | Release |
| --- | --- | --- | --- |
| [Village Simulator](scripts/village-simulator/) | Compare building levels, army sizes, costs and recruitment times. Save and duplicate plans. | English, Română | [1.0.0](https://github.com/micovi/tw/releases/tag/village-simulator-v1.0.0) |

## Try Village Simulator

**[Download the offline demo](https://github.com/micovi/tw/releases/download/village-simulator-v1.0.0/village-simulator-demo.html)** and open the HTML file in a browser. It uses synthetic data. You can try every tab without an account or browser extension. The demo's costs and timings are illustrative.

**In-game status** — This version has no official approval. Check the [game rules](https://www.tribalwars.net/page/rules) and [Script Library](https://support.innogames.com/kb/TribalWars/en_DK/6023) for your market before using any script in-game. GitHub releases are provided for review and testing.

## Development

Use Bun 1.4.4 from the repository root.

```sh
bun install --frozen-lockfile
bun run check
bun run preview
```

Open the local address printed by the preview command. To build just the simulator, run `bun run build village-simulator`. The output is a self-contained JavaScript file and its SHA-256 checksum under `dist/`.

- `scripts/<slug>/` contains an entry point, styles, metadata, tests and a guide for one script.
- `shared/` contains common game types, panel mounting, UI controls and theme tokens.
- `tools/` contains the build, demo and local preview tools.

To add a script, create a directory with `script.json`, `index.tsx` and `styles.css`, then add its tests and guide. The build discovers each manifest automatically. Use a distinct panel ID and storage prefix, and tag releases as `<slug>-v<version>`.

See [third-party notices](THIRD_PARTY_NOTICES.md). Tribal Wars is a game by InnoGames. This project is independent of InnoGames.
