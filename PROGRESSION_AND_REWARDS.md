# Progression and rewards

## Principles

Progression recognizes exploration and survival. Competitive starting conditions remain fair. No paid power, stat boosts or extra currency are planned.

## Records

- Successful returns record completion of the Solo Survival escape.
- Reality Fragments contribute to exit activation. Discoveries track unique landmarks and environmental clues.
- Rivalry records extracted energy successfully banked in a match.
- Survival records track time alive and dimension-related achievements.
- Personal bests distinguish successful returns from failed solo runs.
- Competitive placements belong to a specific match and mode.

The legacy solo build stores local run count, extraction count, best extracted energy, best score and longest survival in browser storage. A migration to return records remains planned, as do achievements, cosmetics and cloud synchronization.

## Reward rules

Record a solo return only after the escape sequence succeeds. Give returns and discoveries stable identifiers and record rewards idempotently. Track carried fragments separately from permanent records. Proposed failure behavior retains discovery and survival records. Fragment retention and solo scoring remain open. Rivalry continues to bank extracted energy after validated completion.

## Unlocks

Cosmetics may include suit colors, helmet finishes or visual effects earned through achievements. They must preserve visibility and cannot change movement, damage, resource access or shift timing. Keep achievements small and legible in the MVP.

## Open decisions

Confirm solo return rewards, fragment consumption and retention, clue rewards, scoring weights, achievement thresholds and local versus account-backed persistence. Server-authoritative records are required for competitive leaderboards.
