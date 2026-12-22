# RULE ZERO

A browser-based third-person survival game about navigating a continuous world whose entire reality changes independently for each player. In Solo Survival, discover a way back to the real world.

The intended solo experience is **Awaken → Explore → Discover → Adapt → Activate → Escape**. Find clues and Reality Fragments, locate the shifting exit and survive the journey home. The game makes practising adaptation and decision-making under uncertainty engaging without claiming proven real-world improvement.

## Project status

The prototype uses Three.js, Rapier collision and a server-side Director. Active shift destinations are Muspelheim, Niflheim, Asgard, Jotunheim, Vanaheim, Alfheim, Nidavellir and Helheim. Void remains available for legacy state. Midgard is reserved for the solo return. Shifts have no advance HUD countdown. The clue-driven exit search and final escape challenge remain planned. Dimensional Rivalry and Last Reality Standing have two-player room prototypes.

Vanaheim includes seeded forests, growing herbs, grazers and predators, rain and a day cycle. Gather ripe herbs with **R** when prompted to restore health and stamina. Plants regenerate after gathering. Running and swimming consume stamina, and the HUD shows stamina and body temperature. Multiplayer gathering and survival values are validated by the match server. Wildlife uses simplified simulation and procedural models.

Phase 3 adds realm-specific life profiles, territorial behaviour, weather and environmental features. Asgard has gusts and a suspended terrace, Nidavellir has timed presses and a moving platform, Alfheim has translucent illusions, Jotunheim has rockfalls and faults, and Helheim has spectral mist. Midgard uses ordinary terrain and settlements. The current solo beacon triggers a short Midgard arrival. These systems use simplified, seeded simulation.

## Documentation

- [Game purpose and problem](GAME_PURPOSE_AND_PROBLEM.md)
- [Game design](GAME_DESIGN_DOCUMENT.md)
- [Game modes](GAME_MODES_SPEC.md)
- [Core gameplay loop](CORE_GAMEPLAY_LOOP.md)
- [Progression and rewards](PROGRESSION_AND_REWARDS.md)
- [Cross-dimension interaction](CROSS_DIMENSION_INTERACTION.md)
- [AI Game Director](AI_GAME_DIRECTOR_SPEC.md)
- [Technical architecture](TECHNICAL_ARCHITECTURE.md)
- [Multiplayer](MULTIPLAYER_SPEC.md)
- [MVP build plan](MVP_BUILD_PLAN.md)
- [Phase 9 polish](PHASE_9_POLISH_PLAN.md)
- [Open decisions](OPEN_DECISIONS.md)
- [Agent instructions](AGENT_INSTRUCTIONS.md)

## Running the prototype

Install Node.js 22.12 or newer and run

```sh
npm install
npm run dev
```

Open http://localhost:5173 and select Enter world. Use WASD to move, Space to
jump, Shift to run and click the scene to look around. Escape releases the
mouse. Press **V** to cycle third person, first person, shoulder, wide, front, side, top-down and isometric views, or select a view from the HUD after releasing the pointer. Scroll to zoom outside first person. The current solo prototype lets you collect at least one fragment, follow the teal beacon and hold E for five seconds to arrive in Midgard.

Choose a playable character on the title screen. The selector previews each model and remembers the choice in browser storage. Character definitions live in `src/characters.ts` and models in `public/models`. Existing humanoid skeletons are used where available. Static models receive an approximate generated rig. Locomotion uses ground samples, leg posing and body lean. Authored animation clips can improve deformation and foot placement further. Confirm distribution rights for supplied character assets before publishing.

For Dimensional Rivalry, create a room or join using its six-digit code in a second browser session connected to the same server. The match starts when both join. The three-minute match ranks banked energy. Equal positive totals share victory. No extraction means no winner.

The Director works without credentials. To enable Gemini, copy .env.example to .env and supply AI_PROVIDER=gemini, AI_API_KEY and an available AI_MODEL. Keep keys on the server. SHIFT_MIN_SECONDS and SHIFT_MAX_SECONDS optionally configure delay bounds between 10 and 300 seconds.

```sh
npm test
node tests/smoke.mjs
node tests/rivalry-smoke.mjs
npm run build
npm start
```

The production server serves the built client and API at http://localhost:3001.

## Production deployment

Build with Node.js 22.12 or newer and npm.

```sh
npm ci
npm run build
npm run test:production
npm start
```

The build produces `dist/` for the browser and `dist-server/` for the compiled
Node server. A runtime installation can use `npm ci --omit=dev`. Set `PORT` to
the port assigned by your host. The server serves the client and API on the same
origin. Use `/api/health` for the host health check. Keep both build directories
in the deployed image or filesystem.

For a container deployment, build and run the included image.

```sh
docker build -t rule-zero .
docker run --rm -p 3001:3001 -e PORT=3001 rule-zero
```

Set optional Director environment variables in the hosting platform. The game
uses its local fallback when no provider is configured. Multiplayer rooms and
sessions live in memory, so run one server instance for now. Restarts end active
sessions. The Docker image includes the bundled client and server.

## Realm frequency

Muspelheim has four selection tickets and each other active realm has one.
This gives it a 40% chance at spawn and about a 44% chance on a shift when the
current realm is not Muspelheim. Consecutive shifts to the same realm remain
excluded. The Director selects among the permitted destinations on each turn.
Adjust the ticket count in `shared/contracts.ts` to tune the distribution.

## World transformation and audio

Realm terrain is generated from the shared seed and geographical coordinates.
Muspelheim has molten channels and volcanic relief. Niflheim has separate glacial
relief and a solid ice channel. The destination world is prepared in batches and
its collision world is created before the active world is replaced. Placement
samples the same triangles used by the rendered terrain.

The browser uses original procedural Web Audio for ambience, music, movement,
environmental events and transition cues. These are synthesized placeholders
for future authored recordings. Sound starts after interaction and volume can
be adjusted in the menu or HUD. No external audio assets are required.

Automated tests cover deterministic generation, placement, collision, audio
source cleanup and multiplayer API flows. Interactive browser performance,
visual quality and audible mixing still require a browser playtest.
The landing illustration is generated by `scripts/generate-landing-art.py`
using NumPy and Pillow. The generated WebP is included in `public/art`.

## Development order

Finalize solo clue, exit and escape rules before implementing the new objective. Verify two-browser competitive gameplay and tune match balance. Cross-dimensional encounters remain a future expansion.


## Last Reality Standing
Select Last Reality Standing to create or join a two-player room. Survive escalating exposure, use active shelter rings and collect fragments to heal. Shelters rotate every minute. The last survivor wins. Two survivors at five minutes or simultaneous elimination produce a draw. Browser gameplay verification remains outstanding.
