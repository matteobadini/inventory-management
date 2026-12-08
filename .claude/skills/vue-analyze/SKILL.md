---
name: vue-analyze
description: Audit the Vue SFCs in client/src for performance and code-reuse opportunities and report ranked, measurable fixes (report only, no edits).
disable-model-invocation: true
---

# Vue structure audit

Frontend-only and read-only: this skill produces a findings report. `/optimize` is the one that deletes code across the whole repo; this one changes nothing, and any fix goes through `vue-expert` afterwards (project rule for `.vue` edits).

## 1. Inventory

Run the scanner from the repo root and keep its JSON outside the repo:

```bash
node .claude/skills/vue-analyze/scan.mjs > "${TMPDIR:-/tmp}/vue-scan.json"
```

It needs `client/node_modules` (run `npm install` in `client/` if `@vue/compiler-sfc` is missing). Per SFC it gives block sizes, `v-for` key issues, function calls inside template expressions, inline `<svg>` roots, watchers and deep watchers, `api.*` calls, composables used, and local function names. `crossFile` lists function names defined in 2+ SFCs and identical CSS rule bodies in 2+ SFCs.

Done when: `scanned` equals the number of `.vue` files under `client/src` and `parseErrors` is empty everywhere (a parse error is itself a finding).

## 2. Confirm each signal in the source

The scanner gives leads; open the file at each line and decide. Work through every check below for every SFC.

### Performance

- **Index keys**: `issue: index-key` or `missing-key`. Real when the list can reorder, filter or have rows inserted; harmless on static lists, so say which.
- **Template calls**: a non-`cheap` call in an interpolation or binding re-runs on every render. Candidate for `computed` when it derives data from reactive state (filtering, sorting, aggregating, formatting a whole list). A per-row formatter like `formatDate(row.date)` is fine; a call in a `v-for` source (`callInSource`) is not.
- **Derived state in watchers**: a `watch` that only assigns a value computed from its source should be a `computed`. Flag every `deep: true` and say what it walks.
- **Fetch pattern**: `api.*` calls per filter change; look for the same endpoint fetched by several views or refetched when only a client-side filter changed. Filters live in `composables/useFilters.js`.
- **Oversized SFC**: past ~400 template or script lines, name the self-contained sections (a chart, a table, a card grid) that would split into child components, with their line ranges.
- **Inline SVG charts**: large `svgRoots` whose path data is computed in the template rather than in a `computed`.

### Reuse

- **Shared functions**: each `sharedFunctions` entry. Compare the bodies: identical or near-identical goes to `utils/` (formatting) or a composable (stateful logic); same name and different behaviour is a naming finding instead.
- **Duplicate CSS**: group the `duplicateCss` hashes by selector family (modal shell, cards, badges, tables). Say whether it belongs in `App.vue` globals or in a shared component that owns the markup too.
- **Repeated markup**: components with the same structure (the `*DetailModal.vue` family, stat cards, status badges) that a base component with slots would replace. Use the shared CSS and shared function names as evidence.
- **Bypassed helpers**: logic reimplemented in a view that `composables/` or `utils/` already provides.

Done when: every SFC has been checked against every rule, every scanner lead is marked confirmed or dismissed with a reason.

## 3. Report

Lead with a table, ranked by impact over effort:

| #   | Category | Finding | Evidence (`file:line`) | Proposed fix | Measure |
| --- | -------- | ------- | ---------------------- | ------------ | ------- |

- **Evidence** lists every site, not one example.
- **Measure** is a number the fix moves and the scanner can recheck: lines removed, duplicate CSS groups, `sharedFunctions` entries, template calls, index keys, SFC line count.
- After the table: the dismissed leads in one line each, then the baseline numbers (total SFC lines, duplicate CSS groups, shared functions, index keys, non-cheap template calls) so a later run can show the before/after.

Done when: each confirmed finding has every column filled; a finding without `file:line` evidence is dropped, not generalised.

## 4. Hand-off

Ask which findings to implement. For each one approved, dispatch `vue-expert` with the finding row as the brief, then rerun the scanner and report the measure before and after.
