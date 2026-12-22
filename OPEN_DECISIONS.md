# Open Decisions --- Do Not Assume

These points are intentionally left open. Keep the implementation
configurable and ask before committing to a design that would be
expensive to reverse.

1.  **Cross-dimension player visibility:** Can players see or hear one
    another when they occupy different dimensions?
2.  **Cross-dimension interaction:** Can they collide, fight, trade, or
    affect each other's world?
3.  **Transition warning:** How much warning should players receive, and
    should it differ by event?
4.  **Shift bounds:** Final minimum/maximum interval and cooldown values
    need playtesting.
5.  **Memory support:** No permanent minimap is preferred. Decide
    whether subtle environmental clues alone are enough or whether
    Memory Echo should be included.
6.  **Match format:** Run-based survival duration, elimination rules,
    and exact scoring weights need tuning.
7.  **Dimension count:** MVP starts with Muspelheim and Niflheim. Add
    more only after the central mechanic works.
8.  **Official hackathon constraints:** The final problem statement,
    judging criteria, permitted APIs, and submission rules override
    assumptions in this pack.

Do not block the first playable prototype on these decisions. Use the
simplest reversible implementation.

## Expansion decisions

- Confirm extraction activation duration, interruption rules and point placement.
- Confirm failure retention, scoring weights and personal record storage.
- Confirm Rivalry match duration, tie-breakers and re-entry rules.
- Confirm Last Reality Standing difficulty progression and disconnect rules.
- Confirm cross-dimension visibility and interaction before implementing encounters.
- Select a secondary free-tier Director provider and define usage budgets.
