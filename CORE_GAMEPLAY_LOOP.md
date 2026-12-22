# Core gameplay loop

**Awaken → Explore → Discover → Adapt → Activate → Escape**

## Player journey

1. In Solo Survival, awaken in an unfamiliar dimension at a safe starting location.
2. Explore the continuous world using landmarks and terrain cues. Discover mysterious locations, environmental clues and Reality Fragments.
3. Collect fragments or energy and monitor health. Clues reveal information about the exit and its activation requirements.
4. Receive a short warning before a player-specific shift. The entire environment changes while geographical position and facing persist.
5. Reassess landmarks, routes, hazards and surface behavior. Gather the required fragments or energy and use clues to locate the exit. Its location or accessibility may change after a shift.
6. Activate the exit and survive the final escape sequence. Return to the real world and show the result.
7. If health reaches zero before returning, end the run and display retained records according to the mode rules.

Dimensional Rivalry retains its timed collection and extraction loop. Last Reality Standing uses survival until the last player remains. Increasing pressure must remain readable and survivable.

## Solo return design

The exit belongs to the narrative and geography. It has no permanent map waypoint. Environmental clues guide the player toward its current location and explain activation requirements. Design the exit's accessibility and relocation rules so shifts preserve the player's coordinates and leave a discoverable route. Activation leads into a survivable escape sequence and a visually contrasting real-world destination. Exact fragment thresholds, clue placement, shift behavior and escape rules remain open.

## Rivalry extraction design

Rivalry extraction points belong to stable geographical locations and have dimension-specific visual representations. Their accessibility, activation duration, interruption behavior and availability are configurable design decisions. Shifts should safely resolve the interaction without instant death.

Show clear feedback for activation, interruption and completion. Competitive extraction and any re-entry rules remain subject to the mode specification.

## Current implementation

The legacy solo prototype uses a fixed beacon, one required fragment and a five-second hold. Leaving range, releasing E, taking damage or shifting interrupts activation. It banks energy on completion and retains discovery and survival records on defeat. These behaviors do not yet meet the new solo return design.

These are configurable prototype defaults in shared/solo.ts. Rivalry has a separate two-player room prototype.
