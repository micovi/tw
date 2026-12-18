# New Barbs Auto

[Catalogue](https://micovi.github.io/tw/#new-barbs-auto) · [Release 1.1.0](https://github.com/micovi/tw/releases/tag/new-barbs-auto-v1.1.0)

This panel uses Demeter’s account checks, verified sitter support and browser lock. It uses only the current source village.

1. Open Loot Assistant. Set up template A or B and disable the filter restricting reports to the current source.
2. Run the script, choose filters and click **Scan**. The scan compares the map with available Loot Assistant reports, outgoing attacks and local target history.
3. Review the preview and click **Start**. The script rechecks eligible targets and home troops. It waits at least **400 ms** between attempts and for the previous request to finish. Other activity on the account can still trigger a server limit.
4. **Stop** pauses the remaining queue. An order already submitted can still complete.

## Resume in this tab

- **Retry & continue** appears when the game explicitly refuses an order with the English attacks-per-second limit. Wait for the limit to clear. The button retries that target if it is still eligible and continues the rest of the batch.
- **Continue** resumes after a stop or interruption. The script checks the map, reports, attacks, troops and template again. It never adds a new village outside the preview. If the result of an order was unclear, review outgoing commands. That target stays excluded.
- Changing filters, starting another scan or reloading the page discards the paused batch. Local history preserves confirmed and pending target IDs across reloads. Version 1.0.0 recorded rate refusals and uncertain outcomes in the same way, so this release preserves those older entries.

Map data can lag behind ownership changes. An absent report does not guarantee that a village is undefended. This script has no official approval. Automatic sending on [Tribal Wars EN](https://www.tribalwars.net/en-dk/page/rules) requires permission. Only run in an authorized environment and avoid competing farming scripts.

## Build and tests

```sh
bun run typecheck
bun run build new-barbs-auto
bun test scripts/new-barbs-auto
```
