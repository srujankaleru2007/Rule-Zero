# RULE ZERO — Game Design Document

## Identity and purpose

RULE ZERO is a desktop-first browser-based third-person open-world survival game with competitive modes. In Solo Survival, the player is trapped in an unstable dimensional world and must find a way back to the real world. The environment is the primary opponent. The game aims to make practising adaptation, situational awareness and decision-making under uncertainty engaging. It makes no claim of proven real-world improvement. See [Game purpose](GAME_PURPOSE_AND_PROBLEM.md).

## Signature mechanic

One continuous geographical world underlies every dimension. Each player experiences an independent reality. The AI Director proposes a bounded shift time, destination, environmental event and modifiers for that player. The server validates the proposal and the engine executes the shift.

A shift transforms the player's entire environment, including terrain, landmarks, rivers, paths, hazards, atmosphere and physics. The player's geographical coordinates and orientation persist. Resolve collisions safely near the same coordinates. Turning around reveals a transformed version of the place the player travelled through. There are no portal-separated maps or local biome swaps.

## Player experience

**Awaken → Explore → Discover → Adapt → Find the exit → Return to the real world**

Explore landmarks and routes for environmental clues and Reality Fragments. Clues reveal information about the exit and its activation requirements. Collect the required fragments or energy, locate the exit, activate it and survive the final escape sequence. The exit may change location or accessibility during shifts and has no permanent map waypoint. The real world is a meaningful destination with a visual identity distinct from the fantasy dimensions. Dimensional Rivalry retains its competitive extraction objective. Last Reality Standing uses survival as its victory condition. See [Core gameplay loop](CORE_GAMEPLAY_LOOP.md).

## Dimensions

- Muspelheim uses volcanic rock, lava, ash and heat hazards, with rough traction.
- Niflheim uses glaciers, frozen rivers, snow and blizzards, with slippery surfaces.
- Alfheim features luminous woodland, rolling valleys and living canopies.
- Nidavellir features terraced stone, column formations and mineral channels.
- Void features radial depressions, violet anomalies and floating distant formations.
- Jotunheim features steep ridges and weathered giant stone formations.

Landmarks share geographical identity while terrain relief and scenery change around them. The real world remains the solo escape destination outside the six fantasy dimensions.

## Modes

Solo Survival is the first complete mode. Dimensional Rivalry adds a shared competitive session and leaderboard. Last Reality Standing is a future environmental survival competition. See [Game modes](GAME_MODES_SPEC.md) for rules and unresolved choices.

## World building

The world has no permanent form. An unknown force may be conducting an experiment on its survivors. Optional ruins, anomalies and fragments suggest this premise through exploration. A linear campaign is outside MVP scope.

## Fairness and accessibility

Keep shift timing unpredictable without advance announcements. Bound physics changes, avoid unavoidable deaths and resolve critical interactions safely. Provide reduced-motion support and make hazards readable. Avoid a permanent GPS minimap by default. Memory Echo and Reality Anchors remain optional future ideas.

## Progression and scope

Recognize successful returns, fragment discovery, exploration, survival records and dimension achievements in Solo Survival. Rivalry retains its extracted-energy scoring. Cosmetics confer no competitive advantage. Avoid paid power, complex inventories, crafting and compulsory combat. See [Progression](PROGRESSION_AND_REWARDS.md).

## Implementation status

The repository has a solo prototype with movement, terrain, two dimensions, Rapier collision, hazards, energy collection, a fixed extraction beacon, local records and a Director. Rivalry and Last Reality Standing have room prototypes. The new clue-driven return objective and final escape sequence are specified here and remain unimplemented. Visual quality needs browser review.
