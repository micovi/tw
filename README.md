# Tribal Wars scripts

[Script catalogue](https://micovi.github.io/tw/) · [Releases](https://github.com/micovi/tw/releases)

An independent collection of tools for planning villages in Tribal Wars. Each script has its own source, documentation and version.

| Script | What you can do | Release |
| --- | --- | --- |
| [Aegis · Tribe Defense](scripts/aegis/) | Share encrypted incoming reports and compare split timings in an authorized environment. | [1.0.0](https://github.com/micovi/tw/releases/tag/aegis-v1.0.0) |
| [Demeter · Farm Planner](scripts/demeter/) | Preview Loot Assistant orders or run continuous sessions in an authorized environment. | [1.1.0](https://github.com/micovi/tw/releases/tag/demeter-v1.1.0) |
| [Kairos · Scavenge Optimizer](scripts/scavenge-optimizer/) | Maximize hourly haul or bring squads back together. | [1.4.0](https://github.com/micovi/tw/releases/tag/scavenge-optimizer-v1.4.0) |
| [New Barbs Auto](scripts/new-barbs-auto/) | Find barbarian villages missing from reports and outgoing attacks. Preview a batch from the current village. | [1.1.1](https://github.com/micovi/tw/releases/tag/new-barbs-auto-v1.1.1) |
| [Village Simulator](scripts/village-simulator/) | Compare building levels, army sizes, costs and recruitment times. Save and duplicate plans. | [1.1.0](https://github.com/micovi/tw/releases/tag/village-simulator-v1.1.0) |

## Demeter · Farm Planner

[Copy the command](https://micovi.github.io/tw/#demeter) · [Guide](scripts/demeter/)

Use one Loot Assistant tab on a personal or verified sitter account. Plan orders by village group, template, distance and arrival gap. Continuous mode can send troops automatically. **Unapproved.** [Tribal Wars EN rules](https://www.tribalwars.net/en-dk/page/rules) require explicit permission. Use only in authorized environments.

```js
$.getScript("https://micovi.github.io/tw/demeter.js");
```

## Try Kairos · Scavenge Optimizer

[Try the demo](https://micovi.github.io/tw/scavenge-optimizer-demo.html) · [Copy the command](https://micovi.github.io/tw/#scavenge-optimizer) · [Guide](scripts/scavenge-optimizer/)

Plan free scavenging trips for one village. Adjust reserves and compare estimated return times and hourly haul. Click **Fill** to populate the troop fields for one option. Sending is manual. This release has no official approval for in-game use.

```js
$.getScript("https://micovi.github.io/tw/scavenge-optimizer.js");
```

## New Barbs Auto

[Copy the command](https://micovi.github.io/tw/#new-barbs-auto) · [Guide](scripts/new-barbs-auto/)

Scan from the current village on a personal or verified sitter account. Filter by points and distance and review the queue before starting a single batch. Sends are spaced at least 400 ms apart. Resume a paused batch in the same tab. Map data may lag behind ownership changes. **Unapproved.** Automatic sending requires explicit permission under the [Tribal Wars EN rules](https://www.tribalwars.net/en-dk/page/rules).

```js
$.getScript("https://micovi.github.io/tw/new-barbs-auto.js");
```

## Try Village Simulator

Copy the jQuery command for the latest stable release or [choose a specific version](https://micovi.github.io/tw/#village-simulator).

```js
$.getScript("https://micovi.github.io/tw/village-simulator.js");
```

[Try the browser demo](https://micovi.github.io/tw/village-simulator-demo.html) · [Direct JavaScript link](https://micovi.github.io/tw/village-simulator.js)

**[Download the offline demo](https://github.com/micovi/tw/releases/download/village-simulator-v1.1.0/village-simulator-demo.html)** and open the HTML file in a browser. It uses synthetic data. You can try every tab without an account or browser extension. The demo's costs and timings are illustrative.

**In-game status** — This version has no official approval. Check the [game rules](https://www.tribalwars.net/page/rules) and [Script Library](https://support.innogames.com/kb/TribalWars/en_DK/6023) for your market before using any script in-game. GitHub releases are provided for review and testing.

## Development

Use Bun 1.4.4 from the repository root.

```sh
bun install --frozen-lockfile
bun run check
bun run preview
```

Open either local address printed by the preview command. To build just the simulator, run `bun run build village-simulator`. The output is a self-contained JavaScript file and its SHA-256 checksum under `dist/`.

- `scripts/<slug>/` contains an entry point, styles, metadata, tests and a guide for one script.
- `shared/` contains common game types, panel mounting, UI controls and theme tokens.
- `tools/` contains the build, demo and local preview tools.

To add a script, create a directory with `script.json`, `index.tsx` and `styles.css`, then add its tests and guide. The build discovers each manifest automatically. Use a distinct panel ID and storage prefix, and tag releases as `<slug>-v<version>`.

See [third-party notices](THIRD_PARTY_NOTICES.md). Tribal Wars is a game by InnoGames. This project is independent of InnoGames.

## Publishing to GitHub Pages

Provide an English description in `script.json`. Publish a stable GitHub release tagged `<slug>-v<major>.<minor>.<patch>` with `<slug>.js`, `<slug>.js.sha256` and optionally `<slug>-demo.html`. The Pages workflow verifies release assets and publishes their exact bytes. The direct link follows the highest stable version per script. Select a version on the site to pin its URL. To keep an older version available only at its pinned address, add its version number to `archivedVersions` in `script.json`. Run `bun run pages` with an authenticated GitHub CLI to generate the same catalogue locally.
