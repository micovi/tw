# Scavenge Optimizer

[Try the demo](https://micovi.github.io/tw/scavenge-optimizer-demo.html) · [Script catalogue](https://micovi.github.io/tw/#scavenge-optimizer) · [Release files](https://github.com/micovi/tw/releases/tag/scavenge-optimizer-v1.3.1)

Plan free scavenging trips for one village. The optimizer estimates the combined hourly haul when each squad leaves again as soon as it returns. Use **Fill** to copy one recommended squad into the troop fields. The script never sends troops.

## Try a plan

1. Open **Troops & reserves** in the bar above the options. Edit **Home** in the demo to model your army.
2. Uncheck any unit type you want to keep at home. The paladin starts unchecked.
3. Set **Keep** for each unit. The percentage applies separately to each remaining troop count, rounded down.
4. Use the checkbox on each option to include or exclude it. A checked option may receive no troops if a smaller number of squads gives a better hourly estimate.
5. Compare recommendations directly on each option. **Haul** includes all resource types. **Duration** is specific to each squad. The whole plan's hourly estimate adds the unrounded rates before rounding.
6. Click **Fill** on the option you want. This replaces the current selection, including setting unused units to zero. Wait for **✓ Filled**. The script checks the fields and the displayed carrying capacity when available. If it cannot confirm the squad, check the selection before sending. Review the counts and use the game's own button on that option to send the squad.

**Reset** clears the demo selection and restores the demo army. Demo counts and durations are illustrative.

## In-game review

This release has no official approval for in-game use. Check your [market rules](https://www.tribalwars.net/page/rules) and the [Script Library](https://support.innogames.com/kb/TribalWars/en_DK/6023).

```js
$.getScript("https://micovi.github.io/tw/scavenge-optimizer.js");
```

The script reads the single-village **Rally point → Scavenging** screen once a second while the bar is open. It uses only data already on the page and makes no requests for game state. It excludes locked, unlocking and busy options. It uses the game's trip duration function and the available unit counts. Standard unit capacities, population costs and a minimum squad population of 10 are used when the page does not expose overrides. Recommendations update automatically when the available troops or options change. Settings persist until a page reload. Close the bar to stop updates and remove the recommendations and run the script again to reopen it.

The optimizer compares several initial splits and moves whole units between options to improve hourly yield. It estimates a good allocation without guaranteeing a global optimum. Delays between trips, full warehouses, premium boosts and changes in the village can affect actual returns.

Automatic updates only change the recommendations. Troop fields change on a manual **Fill** click. There is no account polling or external data collection. Icons use the game's own graphics when available. The standalone demo needs no account or external assets.
