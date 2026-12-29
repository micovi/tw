# Aegis · Tribe Defense

When the first torch appeared on the ridge, Athena raised the Aegis. In its bronze, every watchman saw the same road, the same riders and the narrow space between them.

**Unapproved.** [Tribal Wars EN rules, sections 6 and 7](https://www.tribalwars.net/en-dk/page/rules) require approval and forbid automatic information sharing. Use only in an explicitly authorized environment. The script never sends troops.

## Open the board

Open a village overview or **Overviews → Incomings** on the desktop site. Run the [catalogue command](https://micovi.github.io/tw/#aegis).

```js
$.getScript("https://micovi.github.io/tw/aegis.js");
```

1. One player selects **Create room** and sends **Copy invite** privately to trusted players in the same world and tribe. Everyone else pastes the invite and selects **Join room**.
2. Joining opens a read-only view refreshed every 30 seconds. Each player decides whether to share. **Share my attacks** sends one report of all unignored attacks across all villages. Clear Incomings filters first. **Repeat every minute** is off by default. In an authorized environment, check it before sharing to keep the report current while the panel stays open.
3. **Share village once** on the village overview sends only the visible incoming attacks. Reload the village first. This replaces your previous report in this browser. The origin or attacker may be unknown if the command has no recognizable label.
4. **Refresh** requests the latest board. During repeat sharing it also scans again. **Stop sharing** or **Remove my report** withdraws this browser's report. **Leave** also forgets the invite. Closing or navigating stops updates. Reports expire 15 minutes after the last upload. Run the command again on a new page to reopen in viewing mode.

## Read the board

Villages with the earliest arrival come first. The times use the game server clock. A report becomes stale after two minutes. A missing millisecond field displays as `???`. The timer is approximate. Browser throttling and network delays can slow updates.

| Arrival at one village | Gap to next | Split midpoint |
| --- | --- | --- |
| 09:56:48:163 | 200 ms | 09:56:48:263 |
| 09:56:48:363 | 200 ms | 09:56:48:463 |
| 09:56:48:563 | — | — |

A midpoint is a planning hint between consecutive arrivals up to two seconds apart. A gap of 0 or 1 ms has no whole millisecond inside it. Labels are hints from game icons or player edits. Always check the game before acting. Reports may omit ignored commands, new attacks or attacks outside a shared village.

## Access and privacy

- The invite is a shared secret. Anyone with it and the world and tribe context can read and submit reports. Aegis checks the active tribe locally. The relay cannot authenticate game identities or revoke individual members. If a member leaves or the code leaks, leave the room and create a new one.
- The invite and a random writer credential live in local storage, scoped to the game world, tribe, player and sitter. Other scripts on that origin may read them. Use a trusted browser and one sharing tab per player. With multiple publishers for one player, the newest report wins. Removing one may reveal an older report until expiry.
- Reports contain the defender name and account ID, scope, attacking player names, coordinates, unit hints and arrival timestamps. The browser encrypts them with AES-GCM before sending. The relay sees an opaque room identifier, writer credentials on updates, ciphertext, sizes, timestamps and normal network metadata. Game cookies, CSRF tokens, raw command names and invite codes are excluded from relay requests.
- The [Cloudflare relay](../../services/aegis/) uses one SQLite Durable Object per room. It accepts up to 150 reports, 192 KiB each and 4 MiB total per room. Expired entries are excluded from reads and removed by an alarm. The client scans up to 25 pages and refuses to publish incomplete lists.

## Development

Run `bun run check` at the repository root. Tests use synthetic data. To self-host, choose a unique Worker name in `services/aegis/wrangler.toml`, deploy with `wrangler deploy --config services/aegis/wrangler.toml`, update the endpoint in `room.ts` and run `bun run build aegis`.
