# Yonyou PPT Fast Layout Validation

## Goal

Make an individual layout correction verifiable in minutes instead of requiring a
full 221-layout render, DOM audit, and contact sheet after every change. Keep the
1.0 release baseline and its final full audit intact.

## Design

The change list is the source of truth for layout-level work. It is stored at
`../references/layout-change-list.json`, with a generated Markdown view beside
it. Each layout has a stable ID, availability state, and an append-only list of
changes. A change records its type, affected files, note, and verification result.

Daily correction flow:

1. Add a pending change for one or more layout IDs.
2. Build an audit deck containing only those layouts.
3. Run the normal structural validators and the visual DOM audit against only the
   selected layouts.
4. Write the passed or failed result back to the latest pending change.

The visual DOM auditor gains `--layouts layout_a,layout_b`. It resolves those IDs
from the rendered deck instead of depending on unstable page numbers.

## Release Gate

The existing 221-layout catalog, full DOM audit, and contact sheet remain the
release gate. They run only when the user explicitly asks for `全量验收` or a
release. Routine visual fixes do not trigger them.

## Verification

The targeted verifier must prove that it builds a deck with only the selected
layouts, passes `validate:goal-spec`, `validate:swiss`, and
`validate:goal-copy`, and produces a targeted visual audit report. The initial
change list is seeded from the 1.0 catalog's 221 passed visual-audit rows plus the
four removed native layouts.
