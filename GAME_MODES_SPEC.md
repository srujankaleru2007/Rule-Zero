# Game modes

All modes share continuous geography, individual dimensional shifts, environmental hazards and the AI Director. Muspelheim and Niflheim are the initial dimensions. Solo has a fixed-beacon prototype pending the return-to-real-world redesign. Dimensional Rivalry and Last Reality Standing have two-player prototypes.

## Solo Survival

**Priority** First complete mode.

Awaken in an unfamiliar dimension and explore for environmental clues and Reality Fragments. Clues reveal the exit and its activation requirements. Collect the necessary fragments or energy, locate the exit, activate it and survive the final escape sequence to return to the real world. The exit can move or become inaccessible after a shift. Do not expose a permanent waypoint. Show activation requirements and interruption rules when discovered.

**Success** Complete the escape sequence and return to the real world. Record the return, discoveries and survival time once. **Failure** Health reaching zero ends the run. Proposed default for testing is to retain discoveries and survival records. Fragment retention remains open.

**Scoring** The prototype awards 100 points per extracted energy, 50 per unique landmark discovery and one per survival second. These are legacy prototype values. Return rewards, fragment scoring and failure retention need a design decision before implementation.

## Dimensional Rivalry

**Priority** After solo extraction is stable.

Players enter one timed session with fair starting conditions and independently scheduled realities. They collect energy and attempt extraction. Shared match time and rules are authoritative on the server. Players need not see one another.

**Victory** Highest extracted energy wins. The prototype uses a 180-second match, one extraction per player and shared victory for equal positive totals. No successful extraction means no winner. A defeated player cannot extract. Re-entry remains open.

The server validates collection and extraction, awards each reward once and publishes the leaderboard. Define match duration and extraction availability before implementing ranked play.

## Last Reality Standing

**Priority** Two-player prototype.

Players survive independently shifting environments. Exposure begins after 20 seconds outside active shelters and rises from 1.2 to 5 health per second over the match. Shelters rotate every 60 seconds. Twelve fragments are available per player, each restoring up to 18 health. Environmental hazards remain active. Health reaching zero eliminates the player. The last surviving player wins.

Simultaneous elimination or two survivors at the 300-second limit produce a draw. A disconnected player forfeits after 15 seconds. These are prototype balance values. Extraction is not a victory condition in this mode. No conventional shooter or compulsory player combat is planned.

## Shared fairness

Use comparable starting resources, transparent rules and bounded difficulty. Independent schedules may differ without making competitive balance arbitrary. Validate schedules and rewards server-side. Cross-dimension encounters remain undecided, as described in [Cross-dimension interaction](CROSS_DIMENSION_INTERACTION.md).


