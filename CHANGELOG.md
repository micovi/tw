# Releases

## Aegis 1.0.0

- Share encrypted incoming reports from Incomings or the village overview in private rooms.
- Compare server arrival times and millisecond gaps by village. Automatic sharing is off by default and requires explicit game permission.

## New Barbs Auto 1.1.1

- Scan when Loot Assistant lists reports without a result dot. Those villages count as known and stay excluded.

## New Barbs Auto 1.1.0

- Wait at least 400 ms between sends and keep one request in flight.
- Resume a stopped batch or retry a target explicitly refused by the game’s attacks-per-second limit.
- Recheck remaining targets and skip confirmed or uncertain orders. Preserve earlier attack history.

## New Barbs Auto 1.0.0

- Compare the world map with Loot Assistant reports, outgoing attacks and local target history.
- Preview filtered targets and recheck them before starting one batch from the current village.
- Reuse Demeter’s verified sitter context, command confirmation checks and session lock. Automatic sending has no official approval.

## Demeter · Farm Planner 1.1.0

- Refresh planning data in a single Loot Assistant tab every 5–10 minutes during continuous sessions.
- Show the delegated player on verified sitter pages. Keep settings separate and stop on mismatched account details.
- Explain startup failures and offer a retry when group loading fails. Other scripts retain their existing account checks.

## Demeter · Farm Planner 1.0.0

- Preview Loot Assistant plans with template A, B or automatic selection after a full haul.
- Save group, distance, arrival gap and report settings per world and player.
- Run explicitly started sessions with a separate refresh tab, confirmation checks and a Stop control in either tab. This script has no approval for in-game use.

## Kairos · Scavenge Optimizer 1.4.0

- Choose **Max resources/hour** or **Equal return time** above the options.
- Compare independent trips with a shared return cycle. Switching goals preserves reserves and never fills or sends troops.
- Keep the existing script and demo URLs.

## Scavenge Optimizer 1.3.1

- Apply troop counts individually so the game can redraw the selection after each edit.
- Verify the fields and displayed capacity before confirming **Filled**. Sending stays manual.

## Scavenge Optimizer 1.3.0

- Use **Fill** on a recommended squad to populate the troop fields. Sending stays manual.
- Recheck availability before filling. Automatic updates leave the troop fields alone.
- Try switching squads in the demo and see the selected troops above the optimizer.

## Scavenge Optimizer 1.2.0

- Check troop counts and option availability on the page once a second while the planner is open.
- Preserve reserves and exclusions during updates. No game requests or troop dispatches.
- Use compact troop controls with game icons and leave space for the game's action buttons.

## Scavenge Optimizer 1.1.0

- Show a recommended squad, duration, haul and hourly estimate on each scavenging option.
- Adjust reserves and troop percentage above the options. Include or exclude each option in place.
- Refresh the plan or close it without changing the game's inputs.

## Scavenge Optimizer 1.0.0

- Compare single-village squad allocations with per-unit reserves and selectable options.
- Show estimated resources per hour, haul and return times.
- Try the self-contained demo with editable troop counts.

## Village Simulator 1.1.0

- Use English on every game market and in the offline demo.
- Keep existing profiles, import codes and direct script links compatible.

## Village Simulator 1.0.0

- First standalone build and offline demo.
- Building upgrades, troop planning, percentage bonuses and parallel recruitment estimates.
- Saved profiles, quick switching, duplication and code import/export.
- No extension required. No official in-game approval.
