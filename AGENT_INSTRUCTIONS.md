# Instructions for the AI Coding Agent

## Current design references

Read [Game purpose](GAME_PURPOSE_AND_PROBLEM.md), [Game modes](GAME_MODES_SPEC.md),
[Core gameplay loop](CORE_GAMEPLAY_LOOP.md), [Progression](PROGRESSION_AND_REWARDS.md)
and [Cross-dimension interaction](CROSS_DIMENSION_INTERACTION.md) alongside the
existing specifications. Complete Solo Survival extraction before competitive
multiplayer. Treat proposed rules as open until approved. Last Reality Standing
and cross-dimensional encounters are future work.

You are the implementation agent for **RULE ZERO**. Treat the documents
in this pack as the product specification. Do not silently replace the
core mechanic with a simpler but different game.

## Your first actions

1.  Inspect the existing repository before changing anything.
2.  Identify the current framework, scripts, installed dependencies, and
    existing code.
3.  Read all files in this pack.
4.  Report the repository state and propose a short implementation
    sequence.
5.  Preserve useful existing code. Do not overwrite project files
    blindly.
6.  If the official hackathon problem statement imposes constraints,
    follow it and explain any conflict with this specification before
    making major changes.

## Product truth: the central mechanic

A player explores one continuous geographical world. At an AI-selected
time, that player's entire world shifts to another dimension. The
player's position and orientation remain anchored to the same underlying
geographical coordinates, but the visible and physical world changes
around them. When the player turns around, the landscape they remember
may now be transformed and difficult to recognize.

This is not: - a portal that teleports the player to a different map; -
a sequence of separate levels; - different biomes changing independently
in different regions; - a texture-only recolor; - one global dimension
shared by every multiplayer player.

## Player-specific reality

Each player has an independent dimension state and shift schedule. In a
multiplayer session, Player A may be in Muspelheim while Player B is in
Niflheim. Their dimension transitions can happen at different times and
have different destinations/events.

The multiplayer session still shares a competition, match rules, and
scoring framework. Whether players can see or interact across dimensions
is an open design decision; do not invent a complex cross-dimension
combat system without confirmation. Keep the architecture extensible.

## AI boundaries

-   AI is the **Game Director**, not a chatbot.
-   It decides a player's next dimension, a bounded shift delay, and an
    optional global event/modifier.
-   It may adapt decisions to gameplay context, but must remain
    unpredictable within configured safety bounds.
-   It must not control per-frame movement, collision, physics
    simulation, or rendering.
-   AI output is untrusted input. Parse it, validate it against
    allow-lists and bounds, and fall back to deterministic logic on
    timeout, invalid output, quota exhaustion, or network failure.
-   Never expose provider API keys in browser code. Call AI from the
    server.
-   Do not make one AI request per frame or per movement tick.

## Engineering rules

-   Prefer a small number of well-separated modules over a large
    monolithic component.
-   Keep world-coordinate identity separate from dimension-specific
    presentation and physics.
-   Use deterministic seeds so the same player/dimension/region can be
    reconstructed consistently after reload or on another device.
-   Separate server-authoritative match state from client rendering
    state.
-   Use TypeScript if the repository supports it; otherwise explain
    before introducing a migration.
-   Add basic loading, error, and fallback states.
-   Do not add paid services or dependencies without explaining why they
    are necessary.
-   Check asset licences and provide attribution where required.
-   Do not claim a feature works until it has been run and verified.

## Build priority

1.  A controllable third-person player and camera.
2.  A compact continuous terrain area.
3.  Muspelheim visual and gameplay representation.
4.  Niflheim representation of the **same underlying geography**.
5.  A complete global shift that preserves player position.
6.  A satisfying exploration/survival objective and score.
7.  AI Game Director with safe deterministic fallback.
8.  Player-specific state and independent shifts.
9.  Solo extraction, banking and results.
10. Dimensional Rivalry synchronization and authoritative scoring.
11. Deployment and future modes as scoped in the build plan.

If time is short, deliver a reliable solo vertical slice first. A broken
multiplayer mode is worse than a clearly labelled prototype.

## Before each major implementation step

State: - what files you plan to create/change; - what the feature will
do; - how it will be tested; - what is intentionally deferred.

After implementation, report: - files changed; - commands run; -
tests/build results; - known limitations; - next highest-priority task.

## Definition of done

The core mechanic is only complete when a player can travel through the
world, trigger a dimension shift, remain at the same geographical
position, and see the entire surrounding environment transform in
meaningful ways---not just change colour.
