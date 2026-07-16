# Yonyou Editable PPTX Theme Chrome

## Problem

The Yonyou body-page chrome is rendered in HTML with a full-page `::before`
pseudo element. Its two background layers paint the title separator and bottom
red bar. The editable PPTX exporter flattens each gradient layer over the whole
pseudo rectangle, ignores its CSS background size and position, and respects the
high `z-index`. The red layer therefore covers the exported content. The same
pseudo-element path does not reliably preserve the `::after` logo.

## Decision

Mark Yonyou body-page roots with a generic exporter annotation. The collector
copies that annotation into its captured tree, skips the root's pseudo elements,
and emits the chrome as native PPTX objects:

- gray 1.5px title separator at x=98, y=145, w=1756;
- red 34px bottom bar;
- the existing Yonyou SVG logo at x=1724, y=57, w=103, h=68.

The separator and bar render before page content. The logo renders after page
content so it remains visible. Cover and chapter layouts retain their existing
pseudo-element path because they do not use the problematic full-page gradient
composition.

## Acceptance

Export a three-page sample containing cover, chapter, and a normal body page.
Render the PPTX to PNG and verify the body page is not covered by a red image,
has visible content, and includes the gray separator, red bar, and top-right
logo. Then export the full catalog as a release-level PPTX regression check.
