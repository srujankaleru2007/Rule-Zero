# Multiplayer Specification — Independent Realities

## Status

Dimensional Rivalry has a two-player in-memory room prototype. Create a room
or join by its six-digit code. A match starts when both players join. The
server simulates horizontal movement, health, collection, extraction and
individual shift schedules. The client renders and predicts movement locally.
Rooms and results are lost on server restart.

## Shared match state

The server owns match ID, mode, seed, roster, start/end times, rules, validated rewards and leaderboard. Individual players own a dimension, shift history, pending event, survival state, carried energy and extracted energy. A shared match never implies a shared dimension.

## Dimensional Rivalry

Players collect and extract in one timed session. Rank by validated extracted energy, with proposed tie-breakers described in [Game modes](GAME_MODES_SPEC.md). Use comparable starting conditions and resource access. The server validates movement or interaction evidence, collection and extraction before crediting rewards. Enforce unique reward IDs and idempotency. Decide match duration and re-entry rules before competitive release.

## Last Reality Standing

Future mode. The server tracks survival and elimination. The final surviving player wins. Difficulty increases within bounded, readable rules. Resolve simultaneous elimination and disconnects according to explicit match rules.

## Events and synchronization

Use match ID, player ID, unique event ID and server timestamps for scheduled shifts, warnings and starts. Clients ignore stale or duplicate events and reconcile to server state. Publish score updates and match results from the server. A shift for one player never changes another player's dimension.

## Visibility and encounters

See [Cross-dimension interaction](CROSS_DIMENSION_INTERACTION.md). Visibility, hearing, collision and interaction across realities are undecided. Do not implement cross-dimension combat by default.

## Acceptance

- Two players share a match and leaderboard while occupying different dimensions.
- A shift affects only its owner and duplicate events do not apply twice.
- Server validation prevents duplicate collection and extraction rewards.
- A reconnect restores authoritative state without granting extra rewards.
- Competitive rules and tie-breakers are visible before play.

## Last Reality Standing prototype
The shared room system supports two players in Last Reality Standing. Exposure increases outside rotating shelters. Fragments heal, and the server determines the last survivor. The match draws at five minutes if both survive. Independent dimensions and schedules remain active.
