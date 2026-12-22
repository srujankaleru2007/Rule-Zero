# RULE ZERO — MVP Build Plan

## Goal

Deliver a browser-playable Solo Survival slice in which a trapped player discovers a way back to the real world. Demonstrate independent whole-world shifts while preserving the player's geographical position. See [Game modes](GAME_MODES_SPEC.md) and [Core gameplay loop](CORE_GAMEPLAY_LOOP.md).

## Priority 1 — Solo Survival

1. Third-person movement, camera and collision.
2. Continuous geography with six dimension representations.
3. Whole-world shifts with position continuity and no advance countdown.
4. Per-player Director scheduling, validation and deterministic fallback.
5. Energy collection, hazards, health and survival feedback.
6. Discoverable clues and Reality Fragments, a shift-sensitive exit, activation, a final escape sequence and return to the real world.
7. Personal records and basic accessibility and performance checks.

The prototype implements movement, shifts, hazards, collection, a fixed beacon and local records. The clue-driven return objective and final escape sequence remain planned. Resolve the open design decisions below before implementing them.

## Priority 2 — Dimensional Rivalry

1. Shared room, match clock and individual player state.
2. Independent Director schedules and player-specific worlds.
3. Server-validated collection, survival and extraction.
4. Idempotent rewards and shared leaderboard.
5. Reconnection and stale event handling.

## Priority 3 — Future expansion

Last Reality Standing, additional dimensions, cross-dimensional encounters, richer environmental storytelling and cosmetics. Resolve open rules before implementing them.

## Acceptance checks

### Solo

- Travel freely and collect energy in a continuous region.
- Shift the entire world while preserving geographical position and facing.
- Change terrain, hazards and physical behavior between dimensions.
- Avoid persistent collision traps and unavoidable transition deaths.
- Discover clues, learn the exit requirements, collect the required fragments and locate the exit without a permanent waypoint.
- Verify exit accessibility and location follow the agreed shift rules while player coordinates remain anchored.
- Activate the exit, survive the escape sequence and return to a visually distinct real world. Record success once.
- End a failed run and display the appropriate retained records.

### Director

- Validate allowed dimensions, events, bounds and cooldowns.
- Fall back on timeout or invalid provider output.
- Keep calls outside render and physics loops.
- Schedule independently per player and ignore duplicate events.

### Multiplayer

- Two players can occupy different dimensions in one match.
- One shift never changes another player's reality.
- Server validates rewards and publishes consistent standings.
- Reconnection cannot duplicate rewards.

### Release

- Run automated tests and a production build.
- Verify browser movement, shifts, clue readability and the solo escape sequence.
- Check the deployed demo and keep provider credentials server-side.

## Scope control

Defer complex crafting, ranked matchmaking, large campaigns and cross-dimension combat. Keep optional providers and persistence configurable. A reliable solo slice takes precedence over unfinished multiplayer.

## Rivalry implementation status
Two-player rooms, independent schedules and in-memory standings are implemented. Browser verification, persistent results and reconnect after reload remain future work.

## Solo design conflicts and decisions

- The current fixed beacon, one-fragment requirement and five-second hold in shared/solo.ts conflict with the discoverable, potentially shifting exit. Retain these as legacy prototype behavior until the redesign is approved for implementation.
- Clue content, placement, discovery tracking and how clues reveal requirements need definition.
- Decide the fragment threshold, whether activation consumes fragments, and how relocation and accessibility work across shifts.
- Define the final escape sequence, failure and interruption behavior, and the real-world destination presentation.
- Decide solo scoring, rewards and migration of existing extraction records. Preserve Rivalry and Last Reality Standing rules.
- AGENT_INSTRUCTIONS.md still calls for solo extraction and banking. Align its instructions before a later implementation pass.
- GAME_STATE_SCHEMA.json does not yet describe clue discovery, fragment requirements, exit state or escape progress. TECHNICAL_ARCHITECTURE.md and AI_GAME_DIRECTOR_SPEC.md also refer to extraction without distinguishing solo return from Rivalry. Review these references when defining the shared contracts and shift behavior.
