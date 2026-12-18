# New Barbs Auto

Standalone panel built using the repository's shared UI and Demeter's existing account verification, Loot Assistant dispatch and cross-tab lock.

1. Open Loot Assistant; set up template A or B and disable the filter restricting reports to the current source.
2. Run the script, choose filters and **Scan**. The map and all available Loot Assistant reports/outgoing attacks are compared. Only the current source village is used.
3. Inspect the preview and click **Start**. The script rechecks the available targets and home troops before sending.
4. **Stop** cancels future sends; any in-flight send is allowed to settle. Unknown outcomes are not retried automatically.

Requested minimum spacing is 200 ms between dispatch attempts, with one request in flight. Game/server latency and restrictions can make this slower. The script respects Demeter's existing session checks, including verified sitter mode, and stores pending/confirmed target IDs for the account in local storage to avoid duplicate attempts.

The world map may lag ownership changes; a target absent from reports is not necessarily historically unattacked or safe. This script has no official approval. Automatic sending on Tribal Wars EN requires permission; only run in an authorized environment. Do not use competing farming scripts at the same time.

## Build and tests

```sh
bun run typecheck
bun run build new-barbs-auto
bun test scripts/new-barbs-auto
```

Release tag: `new-barbs-auto-v1.0.0`; assets `dist/new-barbs-auto.js` and `dist/new-barbs-auto.js.sha256`. The repository's release-based Pages pipeline can publish both after the source has been committed.
