# Yonyou PPT Skill

`yonyou-ppt` is a standalone Codex skill for generating editable Yonyou-style government and enterprise presentation decks. It ships with its own HTML deck generator, Yonyou red-white visual system, layout query tools, goal validation, media staging, PPTX/PDF export, and visual audit scripts.

## Use Cases

- Government reports, state-owned enterprise reviews, and project retrospectives
- Business reviews, implementation plans, promotion defenses, and data reports
- Decks that need a fixed Yonyou red-white look, browser editing, and PPTX/PDF export

## Installation

Install from a repository:

```bash
npx skills add <your-yonyou-ppt-repo-url> --skill yonyou-ppt
```

Install from a local checkout:

```bash
npx skills add /path/to/yonyou-ppt --skill yonyou-ppt
```

The installed skill should contain:

```text
yonyou-ppt/
  SKILL.md
  README.md
  project/
  references/
  scripts/
```

## Usage

In Codex, ask for a deck:

```text
Use yonyou-ppt to create a 10-page government project review deck in the fixed Yonyou red-white style.
```

The default output is an editable HTML deck. PPTX/PDF export runs only when explicitly requested.

## Local Commands

Query layouts:

```bash
npm --prefix project run layout:query -- --theme theme10 --role content --limit 12
```

Inspect a layout contract:

```bash
npm --prefix project run inspect:layout -- --compact theme10_page010
```

Render a goal file:

```bash
scripts/render_goal_deck.sh output/demo/goal.json output/demo/ppt/index.html
```

Validate the HTML deck:

```bash
npm --prefix project run validate:swiss -- output/demo/ppt/index.html
```

Export PPTX:

```bash
npm --prefix project run export:pptx -- output/demo/ppt output/demo.pptx
```

## Quality Rules

- Fixed light Yonyou red-white visual style.
- Body-page title around `48px`, red `#D81518`, positioned above the gray rule.
- Title area should contain only the main title.
- Top-right logo, top gray rule, and bottom red bar are structural theme elements.
- Charts and preview controls use Yonyou red as the accent color.
- Text must remain readable and meet basic WCAG contrast expectations.

## Layout Expansion

The current stable pool focuses on the Yonyou `theme10` layouts. Additional layouts from other source themes will be migrated in batches into `yonyou_ext_*` layouts after visual adaptation and audit.
