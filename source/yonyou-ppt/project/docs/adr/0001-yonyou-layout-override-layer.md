# ADR-0001: Use a Final-Loaded Yonyou Layout Override Layer

## Status

Accepted

## Context

The shared theme10 skin and hundreds of layout-specific corrections were held
in one large template string inside `client-runtime.jsx`. A local correction was
hard to isolate, its cascade order depended on unrelated runtime styles, and a
small review encouraged unnecessarily broad rebuilds and audits. The 1.0 layout
pool is frozen at 221 layouts and must not expand during review.

## Decision

Keep common theme10 tokens and cross-layout rules in the runtime skin. Store all
top-level rules whose selectors reference `data-page-key` or
`data-yonyou-layout-key` in `yonyou-layout-overrides.css`.

Bundle that CSS as text, create a dedicated style node after a theme10 layout is
rendered, and keep that node last in `document.head` with a guarded
`MutationObserver`. Expose enabled and disabled states through
`window.__yonyouLayoutOverrides` for focused inspection.

Use single-layout previews for individual issues, 20-layout decks for human
browsing and end-of-batch checks, and reserve the full 221-layout audit and PPTX
export for the final 1.0 release gate.

## Consequences

### Positive

- Layout corrections have an explicit ownership boundary and predictable final
  cascade position.
- Single-layout refresh and validation become the default development loop.
- Automated tests can prevent layout-specific selectors from returning to the
  shared runtime skin.

### Negative

- The runtime owns one additional style node and a small head child-list
  observer.
- A layout correction that should be promoted to a shared rule requires an
  explicit move between the two layers.

### Neutral

- The delivered JavaScript remains self-contained because esbuild embeds the
  CSS text in the runtime bundle.
- The frozen layout registry and layout IDs are unchanged.

## Alternatives Considered

**Keep all CSS in `client-runtime.jsx`**

- Rejected because ownership and cascade order remain implicit and the file
  continues to grow with every layout correction.

**Create one stylesheet per layout**

- Rejected because 221 assets and conditional loading paths add operational
  complexity without improving the current single-runtime delivery model.

**Rely only on selector specificity**

- Rejected because later-inserted theme styles could still override equal or
  stronger declarations, and the architectural boundary would remain absent.

## References

- `docs/plans/2026-07-14-fast-layout-validation-design.md`
- `docs/plans/2026-07-14-yonyou-layout-overrides-implementation-plan.md`
- `src/components/themes/yonyou-layout-overrides.css`
