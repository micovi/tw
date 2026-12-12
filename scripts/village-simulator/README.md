# Village Simulator

[Română](README.ro.md) · [All scripts](../../README.md) · [Download demo](https://github.com/micovi/tw/releases/download/village-simulator-v1.0.0/village-simulator-demo.html)

Plan a village and compare army compositions. The simulator reads the current village's building levels on first use and restores the last saved profile on subsequent launches. It never submits orders or changes the village.

## First simulation

1. Choose **Buildings**. Use the level controls or type a value. A locked row lists missing requirements.
2. Enter troop counts in **Units**. The table shows training time, carrying capacity and population. Units with unmet requirements are excluded from totals.
3. Adjust percentage modifiers in **Bonuses**. Check farm capacity and the estimated recruitment time for each building.
4. Open **Settings**, name the plan and save it. Use **Duplicate** to compare variants without overwriting the original. The copy uses the saved values, leaving your draft intact.
5. Switch profiles using the top tabs. Use **Export** to share a profile code. **Import** loads a draft that you can save under a new name.

The building table shows the last upgrade at each selected level. The summary adds up all levels from zero and all eligible units, even if your village already has some of them. Missing unit prices produce an incomplete estimate. Recruitment queues run in parallel. Times assume continuous recruitment and sufficient resources.

## Language and storage

The interface follows the game locale with English as the fallback. Change it in **Settings → Language**. Profiles are stored per world and player in the current browser. Export them before clearing site data. A code includes the profile name, levels, counts and bonuses. It is readable by anyone who receives it.

## Review and distribution

The [release](https://github.com/micovi/tw/releases/tag/village-simulator-v1.0.0) contains a standalone JS build, a SHA-256 file and a self-contained HTML demo. **This release is not approved for in-game use.** The demo uses a fictional world without game images.

On a game page the script uses three same-origin world configuration reads and the game's unit information API. Numeric world data and unit costs are cached locally for up to an hour. Icons come from the game page or its asset CDN. The project includes no game images, telemetry or remote script loader.

The profile import format also accepts codes from the [original Building & Unit Calculator](https://media.innogamescdn.com/com_DS_HU/scripts/building-unit-calculator.js). This implementation is maintained separately.
