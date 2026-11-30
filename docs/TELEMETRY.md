# SPHERE-198X Telemetry

## Local setup
1. Start the local ingest/MCP server:
   ```powershell
   cd "R:\Progect DEV\DCL\dcl-local-mcp"
   npm start
   ```
2. Verify:
   ```powershell
   Invoke-RestMethod http://127.0.0.1:8080/health
   ```
3. Start the scene preview as usual.

The scene sends events to `http://localhost:8080/ingest` with Bearer token `dev-token`.

## Configuration
`src/networkConfig.ts`:

```ts
export const TELEMETRY_CONFIG = {
  enabled: true,
  endpoint: 'http://localhost:8080/ingest',
  token: 'dev-token',
  sceneId: 'sphere-198x-turret-relay-raid',
  heartbeatIntervalMs: 5000,
  defaultThrottleMs: 450
} as const
```

Set `enabled: false` before publishing to Decentraland unless a public HTTPS ingest endpoint is configured.

## Events
- `player_enter`
- `player_leave`
- `player_heartbeat`
- `turret_switch`
- `turret_fire_batch`
- `boss_hit`
- `boss_phase_change`
- `shield_break`
- `overheat_alarm`
- `limbo_teleport`
- `round_start`
- `round_end`
- `sync_mismatch`

## Output
Events are appended to:

```text
R:\Progect DEV\DCL\dcl-local-mcp\data\events.jsonl
```

Each event is normalized by the MCP server to:

```json
{
  "type": "event_name",
  "userId": "0x...",
  "sceneId": "sphere-198x-turret-relay-raid",
  "ts": 1796058970123,
  "position": { "x": 16, "y": 2.2, "z": 16 },
  "data": {}
}
```

## MCP tools
- `get_online_players`
- `get_player_events`
- `get_scene_summary`
- `record_event`
- `get_ingest_info`