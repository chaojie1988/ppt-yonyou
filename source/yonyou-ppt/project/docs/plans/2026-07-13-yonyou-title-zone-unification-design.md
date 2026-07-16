# Yonyou Extension Title Zone Unification

## Scope

Apply one title-zone contract to all `yonyou_ext_001` through `yonyou_ext_135` layouts and rerender the four audit decks.

## Contract

- The title band contains exactly one visible text element: `.yonyou-ext-standard-title`.
- The title remains at `left: 123px`, `top: 66px`, `font-size: 48px`, `line-height: 1.14`, and `#D81518`.
- Source titles, subtitles, kickers, overlines, eyebrows, brand labels, and other source header metadata are hidden.
- The gray line remains at `y = 145`, the logo remains visible at the upper right, and the bottom red bar remains visible.
- Source content is visually isolated below the title band. Any layout whose substantive content still crosses the safe boundary must fail DOM audit and receive a scoped layout adjustment.

## Implementation

The runtime receives the merged source props. It collects header-like text values, matches rendered source nodes against those values, and marks them as header remnants. It also removes any other leaf text rendered inside the protected title band. A theme-level foreground band prevents source graphics from showing through the title area.

The DOM audit verifies one standard title, zero other title-band text nodes, correct title geometry, the gray line, logo, bottom bar, contrast, and known content-container intrusions. Batch-specific CSS remains only for layouts whose body geometry cannot satisfy the shared rule automatically.

## Verification

Rerender Batch 1 through Batch 4 from their audit goals. Run goal-spec, Swiss, strict DOM audit, and contact-sheet capture for each batch. Inspect every contact sheet for duplicate headings, clipped body content, logo overlap, and content crossing the gray line.
