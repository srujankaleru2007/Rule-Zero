# RULE ZERO --- Technical Architecture

## Current implementation and expansion

The current client uses React, Vite, TypeScript, direct Three.js and Rapier.
The Node server provides individual Director sessions. Shared rooms, server
validated extraction and competitive scoring are planned. Current scores are
calculated locally for the solo prototype.

Add mode rules and extraction lifecycle as shared contracts before building
multiplayer. Keep carried energy separate from banked energy. For competitive
matches, validate collection and extraction on the server and persist unique
reward IDs to prevent duplicate credit. Publish authoritative results to
clients. See [Game modes](GAME_MODES_SPEC.md) and
[Progression](PROGRESSION_AND_REWARDS.md) for rules and open decisions.

## 1. Recommended stack

Use the repository's existing stack if it is already viable. If starting
from an empty repository, the suggested stack is:

  -----------------------------------------------------------------------
  Layer                   Suggested technology    Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                React + Vite +          Menus, HUD, settings,
                          TypeScript              lobby

  3D rendering            Three.js through React  Terrain, objects,
                          Three Fiber             lighting, effects

  3D helpers              Drei                    Cameras, loaders,
                                                  common scene helpers

  Physics                 Rapier /                Movement, collisions,
                          `@react-three/rapier`   surface behaviour

  State                   Zustand or a small      Client game state
                          context/store           

  Backend                 Node.js + TypeScript    Match authority, AI
                                                  calls, scores

  Realtime                Socket.IO               Rooms, player state,
                                                  shift events

  AI                      Gemini or another       Game Director decisions
                          available provider      

  Persistence             Supabase/Postgres       Profiles, records,
                          (optional)              leaderboard

  Hosting                 Vercel frontend +       Public demo
                          suitable Node host      
  -----------------------------------------------------------------------

Do not add every library immediately. Confirm compatibility and install
only what the current implementation needs.

## 2. Major modules

Suggested logical modules (adapt names to the repo):

-   `game/world/WorldRoot` --- persistent world coordinate system and
    loaded region.
-   `game/world/dimensions/` --- dimension definitions and
    visual/physical configuration.
-   `game/world/terrain/` --- seeded terrain and landmark generation.
-   `game/player/` --- controller, camera, movement state.
-   `game/systems/DimensionTransition` --- transition lifecycle and
    position preservation.
-   `game/systems/Collectibles` --- energy fragments and scoring events.
-   `game/systems/Hazards` --- dimension-specific hazards.
-   `game/ui/` --- HUD, menus, match screen.
-   `server/director/` --- AI provider adapter, prompt, schema
    validation, fallback.
-   `server/matches/` --- rooms, players, match lifecycle, scoring.
-   `server/realtime/` --- Socket.IO event handlers.
-   `shared/contracts/` --- shared TypeScript types and validation
    schemas.

These are suggested boundaries, not a demand to create dozens of empty
files.

## 3. Persistent geography vs dimension representation

Keep two concepts separate:

**Persistent geography** - world seed; - world coordinates; -
region/chunk identity; - landmark identity; - underlying route/topology
identity.

**Dimension representation** - terrain mesh or shape variant; -
materials and textures; - lighting, sky, fog, particles; -
dimension-specific props and landmark appearance; - hazards and
collectible presentation; - surface friction and other physical
properties.

A dimension shift changes the second set while preserving the first set
and the player's geographical position.

For a small MVP, use a compact hand-authored terrain with two
dimension-specific variants. This is more reliable than attempting
unlimited procedural generation under a short deadline.

## 4. Transformation implementation

A practical first implementation: 1. Build a persistent world root with
a stable coordinate origin. 2. Define a dimension configuration object
for each realm. 3. Render the active dimension's terrain and props from
the same world seed/region identity. 4. At shift time, run a transition
effect (fog, particles, lighting fade, sound). 5. Swap or morph the
active dimension representation. 6. Preserve player position and
orientation. 7. Reconcile the player's collider with the new terrain
safely. 8. Update hazards, surface materials, and physics parameters. 9.
Update the active dimension state.

The initial version may cross-fade between two prebuilt representations
of the same geography. The final result must still read as the same
place transformed, not a teleport to another scene.

## 5. Physics

Keep modifiers bounded and explicit. For example: - gravity
multiplier; - surface friction; - hazard intensity; - environmental
damage rate.

Use Rapier's supported APIs and verify actual behaviour in the installed
version. Do not assume changing a material property automatically
changes physics; map dimension configuration to the physics engine
deliberately.

## 6. Multiplayer model

The server owns: - match ID and room; - player IDs; - score and survival
state; - each player's current dimension; - each player's pending
shift; - event IDs and scheduled timestamps.

The client owns rendering and local prediction, but cannot
authoritatively decide scores or another player's dimension.

Each player has an independent world presentation state. For
scalability, clients can render their own dimension locally based on
server-authorized state. The server does not need to stream a separate
complete 3D world mesh for every player.

## 7. AI integration

Use a provider adapter so the game is not tightly coupled to one AI
vendor. The server calls the provider, validates the structured
response, and stores a pending per-player event.

If no AI credentials are available, the deterministic fallback must keep
the game fully playable.

## 8. Performance

-   Start with a small world and a limited number of visible objects.
-   Use instancing for repeated collectibles/props where appropriate.
-   Avoid rebuilding the entire scene every React render.
-   Keep expensive terrain generation outside the animation frame loop.
-   Use chunk streaming only when the compact world needs it.
-   Profile before adding optimization complexity.

## 9. Deployment and secrets

-   Frontend environment variables exposed to the browser must never
    contain private API keys.
-   AI provider key belongs only in backend environment variables.
-   Configure CORS and allowed origins for the deployed frontend.
-   Add health endpoints and clear error logs.
-   A local fallback mode should work without an AI key.
-   Confirm the hosting provider supports the required long-lived
    WebSocket connections before choosing it for multiplayer.
