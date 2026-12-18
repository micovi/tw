# Demeter · Farm Planner

[Catalogue](https://micovi.github.io/tw/#demeter) · [Release 1.1.0](https://github.com/micovi/tw/releases/tag/demeter-v1.1.0)

*When the granaries ran dry, Demeter gave each village a handful of grain and one instruction. Leave time between harvests. By autumn the last cart had barely cleared the gate when the first field turned gold again.*

**No approval for in-game use.** [Tribal Wars EN rules, sections 6 and 7](https://www.tribalwars.net/en-dk/page/rules) require explicit approval for Loot Assistant scripts and prohibit automatic troop dispatch without permission. Use only in an authorized environment. The original script’s status does not carry over to Demeter.

Demeter is an independent TypeScript implementation inspired by [Warre’s FarmGod, distributed by higamy](https://higamy.github.io/TW/Scripts/Approved/FarmGodCopy.js). It does not load FarmGod, require a browser extension or store a copy of the running script.

## Review a plan

On the Loot Assistant page, with Premium and Loot Assistant active, load the current build.

```js
$.getScript("https://micovi.github.io/tw/demeter.js");
```

1. Choose a village group. The default includes all villages. Set the maximum distance in fields and the minimum gap between arrivals on the same target. Defaults are 25 fields and 10 minutes.
2. Choose **A · B after full loot** to switch to B when the previous report indicates a full haul. You can also fix A or B. Configure the templates in the game. Turn off the filter for reports from the current village only.
3. **Include partial losses** allows yellow reports. Red reports stay excluded. On NL, the optional new barbarians setting uses the world village list and excludes new targets with outgoing attacks.
4. **Preview plan** reads the selected villages, reports, outgoing attacks and unit speeds. Orders are sorted by distance for each source and use only available troops. The planner checks estimated arrivals against outgoing and planned commands. Actual timings depend on the game and the browser.
5. The preview sends nothing. A row button submits one order. With the list itself focused, Enter submits the first row. Changing settings clears the plan. Recalculate after five minutes.

## Account sitting

The panel shows **Sitter** and the delegated player’s name or ID. Check it before starting. The game must already have granted access to that account and the relevant actions. Demeter checks the delegated account on the page, the returned overview data and the native send link. If the context is missing or changes, it stops without falling back to the personal account. Settings are kept separately for each world, sitter and player.

If the panel cannot start, read the message above Loot Assistant. Resolve any game checks or conflicting FarmGod session first. **Retry** reloads the group list. If an older copy is loaded, stop that copy, reload the page and run the command again.

## Continuous sessions

**Enable auto-send** and **Start** authorize repeated orders for the chosen group. Keep this Loot Assistant tab open. Use a browser with Web Locks support.

Demeter waits for the game to confirm each order. After the round, including an empty round, it waits 5–10 minutes, fetches the latest troops, reports, templates and outgoing commands, then builds a new plan in the same tab. The game page itself stays in place. The displayed refresh time uses the browser clock. Browser suspension or background throttling can delay execution.

- **Stop** prevents further orders. An order already submitted can still complete. Check outgoing commands if a result is unclear. There are no automatic retries of failed sends.
- A login or game check, changed account, lost tab, rejected order or missing confirmation ends the run. Resolve the issue manually before starting again.
- The script shares a browser lock with TWR FarmGod and respects TWR engine farming and timed village reservations. Avoid running other farming tools in parallel.
- Refreshing or closing the tab ends the session. To restart, load the command again. Only planning settings persist in local storage, scoped to the world and player. Start permission, orders and session credentials are never saved by Demeter.

## Verification

Run `bun run check` from the repository root. Tests use synthetic pages and mock command callbacks. The browser test used a single local tab with a simulated sitter account and an accelerated idle interval. Live account behavior has not been verified.
