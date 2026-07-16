# Yonyou Layout Override Layer Implementation Plan

## Goal

Separate layout-specific corrections from the shared Yonyou theme skin and make
the review loop proportional to the layout being changed. Keep the frozen
221-layout pool intact and reserve full-catalog work for the 1.0 release gate.

## Implementation

1. Move every top-level selector containing `data-page-key` or
   `data-yonyou-layout-key` from `client-runtime.jsx` into
   `yonyou-layout-overrides.css` using a brace-aware CSS scanner.
2. Import the stylesheet as text through the existing esbuild `.css: text`
   loader and install it after the React render completes.
3. Keep the override style as the final element in `document.head`, including
   when later runtime styles are inserted.
4. Expose `window.__yonyouLayoutOverrides` with enabled and disabled states for
   focused comparison.
5. Add a regression test proving layout selectors stay out of the shared skin,
   the override file contains only layout-scoped rules, and runtime ordering and
   two-state controls remain wired.

## Validation Workflow

- A 20-page batch exists for human browsing only.
- A concrete issue uses a single-layout preview that mounts only that layout.
- After a change, refresh the existing preview; do not recopy or rebuild every
  asset.
- When a control has an enabled/disabled state, inspect only those two states.
- Run targeted validation after the user confirms the visual correction.
- Run one batch check after each set of 20 layouts is complete.
- Run the 221-layout audit and PPTX export once, immediately before 1.0 release
  acceptance.

## Verification

Run the focused override-layer test, rebuild the theme10 runtime, and perform a
single-layout smoke check against the user-confirmed layout. Do not run the full
catalog audit or PPTX export as part of this refactor.
