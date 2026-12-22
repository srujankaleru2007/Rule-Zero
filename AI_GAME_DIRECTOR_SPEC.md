# AI Game Director — Functional Specification

## Role

The Director proposes gameplay events for an individual player. It is not a chatbot and does not generate geometry or control movement, rendering or physics frame by frame. The server validates and schedules decisions. Each player's schedule and events are independent.

## Inputs

Use minimal opaque session identity, current dimension, seed, survival time, energy, shift count and mode. Future inputs may include recent damage, exploration, shift history and difficulty band. Avoid personal data. The current prototype supplies a subset of these inputs.

## Decisions

The contract contains nextDimension, shiftDelaySeconds, globalEvent, modifiers and transitionCue. Allowed dimensions are MUSPELHEIM, NIFLHEIM, ALFHEIM, NIDAVELLIR, VOID and JOTUNHEIM. Select any dimension different from the current one. Events are NONE, ASH_FALL for Muspelheim or BLIZZARD for Niflheim. Modifiers contain bounded gravity, friction and hazardIntensity. The cue must match the destination mapping in shared/contracts.ts.

Future dimensions and event combinations require explicit allow-list changes. Difficulty should respond to recent play and avoid repetitive sequences while retaining safe bounds. These adaptive policies need further implementation and playtesting.

## Timing and validation

Use variable per-player intervals within configured bounds. The server validates dimensions, event identifiers, numeric ranges and timing before storing a unique event ID and server timestamp. Keep scheduled times hidden from the HUD and show the transition when it occurs. Enforce cooldowns and safe interaction states, particularly escape or competitive extraction. Never apply an unsafe shift that causes unavoidable death. Ignore stale events and make retries idempotent.

## Providers and fallback

Use a provider-independent decision interface. Target a configurable free-tier primary and secondary provider, with timeouts and bounded retries. Validate each response. If both fail or are unavailable, use a deterministic seeded local decision. Free-tier availability and quotas may change. Keep credentials on the server and track usage.

The current implementation supports Gemini and a deterministic fallback. A second external provider, usage budgeting and full difficulty adaptation are planned. The client can run with local scheduling when the service is unavailable. That offline mode is unsuitable for authoritative competition.

## Multiplayer

Bind decisions to match and player IDs. The server owns schedules and publishes warnings and shift events. Client rendering follows the authorized dimension. Shared matches and real-time event delivery remain planned.
