# Technical design: Day page layouts

Status: **approved** (2026-12-17). Part of release 0.27.0, on `feature/day-page` (PR #15), on top
of `docs/dev/history/technical-design-day-page.md` (as built up to e69c311). Board: Design canvas
"Kept day page", boards "Layout variants" and "Day page settings".

The first device tests showed: the box guides and quarter-hour ticks are invisible on e-ink; the
Supernote's toolbar and page bar cover parts of the page; the writing lines are too tall; and the
printed todos can't be steered. This design makes the page's look a set of named, per-weekday
layouts, edited on their own settings page with a preview, and keeps pages already made working.

## 1. Requirements (decided 2026-12-17)

### 1.1 Layouts

- **L1 Named layouts.** The user keeps one or more page layouts ("Workday", "Weekend"). Each day of
  the week belongs to exactly one layout. A new day page uses the layout of its weekday; the
  Tomorrow tab's "+ Page" uses tomorrow's.
- **L2 A layout's values:** first hour and last hour shown (at most 20 hours on a page); todo line
  height (in mm, 6-10 mm); printed todos: how many (0-10) and from what (**Next**, **Due only**,
  **Nothing**); font size of printed todos and of printed meetings; which side the Supernote toolbar
  is on (**Left, Right, Top, Bottom, None**), kept free. Defaults ("Workday", every day): 7-20, 8 mm
  (72 px), 5 printed todos from Next, both fonts 30, toolbar left.
- **L3 Space follows the values.** The schedule takes the height left after header, toolbar and
  page bar; the hour height follows from the hours shown. The printed-todo area is sized for the
  number of printed todos at their font size; the writing lines fill the rest. A range that leaves
  less than 6 mm per quarter hour is refused with a short reason.
- **L4 Reserved areas stay white**, nothing is drawn there:
  - toolbar left / right / none: the page bar at the bottom (120 px);
  - toolbar bottom: the toolbar at the bottom (100 px) and the page bar, which then moves to the top
    (100 px);
  - toolbar top: the toolbar at the top (100 px) and the page bar at the bottom (120 px) - to be
    confirmed on the device (§8).
  - left / right: 90 px at that side.
- **L5 Existing pages keep their layout.** A change applies from the next new page; a page already
  made keeps its grid and is read with it. There is no redraw of an existing page (the SDK can't
  swap a page's template).
- **L6 Preview.** The settings page shows the page as the selected layout draws it, with today's
  meetings and printed todos, updated after each change.

### 1.2 Look

- **L7 Guides visible:** box guides, quarter-hour ticks and a new dashed half-hour line in the slots
  are drawn at grey 170 (was 225); rules stay 200, hour labels 110.
- **L8 Header:** the date in bold on the left, "Week 51" in the middle, "Refreshed 9:05" small on the
  right.
- **L9 Meetings as bars.** A printed meeting is a black bar from start to end at the left of the slot
  column with a short tick at its start, and its title only (no times), on one line, shortened with
  "…". Overlapping meetings get their bar beside the previous one.
- **L10 Written meetings look the same.** When a meeting the user wrote is replaced (dot, immediately
  or on open), the user's gutter line and title ink are removed and Kept draws the same bar and
  title. The dot that re-reads an edited meeting goes at the bar's lower end.

### 1.3 Printed todos

- **L11 From:** **Next** - Daily's Next list (`#next` and due today, tomorrow or earlier; never
  waiting, someday, done); **Due only** - due today or earlier; **Nothing**.
- **L12 Context:** the context chosen on Daily at the time of printing applies (Show/Except, as on
  Daily); no context, every todo.
- **L13 Order:** overdue and due today first, then due tomorrow, then the rest in Daily's order. More
  than fit: the last line is "+ n more in Kept".
- **L14 Not twice:** a todo whose source is this day page is not printed on it.

### 1.4 Settings and cleanup

- **L15 Where:** Settings → Note setups shows a link **Day page ›** above the setups list while the
  Day page switch (Settings → Features) is on. The switch stays in Features. The Day page settings
  page holds the layouts, the preview and the settings for all day pages (folder, replace mode,
  colour feedback); Features keeps only the switch and a line pointing to Note setups.
- **L16 Save / Cancel** as on a note setup's page: changes are a draft until Save.
- **L17 Templates in use · unused.** The settings page shows "Templates: n in use · n unused" and
  **Remove unused…**. "In use" = used by a day page of the last 14 days or a later day, in the
  current year's note and, for the first days of January, last year's. Remove asks once (naming the
  files) and deletes the others.
- **L18 Remove Kept's data** lists the day-page templates and the capture record as one kind.

## 2. Current state (e69c311)

- `domain/dayPage/layout.ts`: module constants (A5X, 7-20, 112 px per hour, 14 lines of 88 px,
  fixed columns), `zoneOf`, `slotTimeAt`, `yOfTime`, `slotBand`, `lineIndexAt`, `lineBand`,
  `lineTextRect`, `lineBoxRect`, `templateSpec()`, `TEMPLATE_VERSION = 1`, greys `{200, 225, 120}`.
  Used by `domain/dayPage/ink.ts`, `storage/dayPage/{capture,refresh,rowWrites,template}.ts`.
- `domain/dayPage/dayPageSettings.ts`: `{folder, replaceMode, printedTodos (0-5), colourFeedback}`,
  per profile. `domain/dayPage/printed.ts`: `MAX_PRINTED_TODOS = 5`, header and refresh texts.
- `storage/dayPage/refresh.ts` `printedContent`: Daily's Next list without a context matcher; text
  boxes with fixed fonts (40 / 24 / 26 / 26); meetings as `9:00 – 10:00 Title` text boxes.
- `storage/dayPage/template.ts`: `MyStyle/kept-gtd/day-page-a5x-v1.png`, drawn by the generic native
  `DayTemplateRenderer.kt` (lines, rect outlines, texts, greys).
- `screens/settings/DayPageSection.tsx` in Settings → Features: folder, replace mode, printed todos,
  colour feedback, Redraw template.
- Native deletes (`GtdParaFileModule.kt`): `deleteKeptTree` only under `EXPORT/kept-gtd` and
  `Note/kept-gtd-demo`; `deleteKeptFile` only Kept's data file names and save copies.

## 3. Design

### 3.1 The layout as a value (domain, pure)

`domain/dayPage/layout.ts` keeps its functions, but every one takes a computed layout instead of
reading module constants.

```ts
type ToolbarSide = 'left' | 'right' | 'top' | 'bottom' | 'none';
type PrintFrom = 'next' | 'due' | 'none';

/** What the user sets; what makes a template. */
interface DayLayoutValues {
  firstHour: number;      // 0-23
  lastHour: number;       // firstHour..23, at most 20 hours
  linePx: number;         // 56-96 (6-10 mm at 226 ppi; the editor steps in mm)
  printedTodos: number;   // 0-10
  todoFont: number;       // 20-40
  meetingFont: number;    // 20-40
  toolbar: ToolbarSide;
}

/** Everything derived: rects of header, schedule, gutter, slots, printed area, box margin, lines. */
interface DayLayout { values: DayLayoutValues; code: string; hourPx: number; lineCount: number; /* rects */ }

computeLayout(values): DayLayout          // L3, L4
layoutProblem(values): string | null      // "Less than 6 mm per quarter hour: show fewer hours."
layoutCode(values): string                // short stable hash of the geometry values + RENDER_VERSION
templateSpec(layout): TemplateSpec        // L7: greys {rule 200, guide 170, label 110}, half-hour dashes
zoneOf(layout, rect), slotTimeAt(layout, y), yOfTime(layout, t), slotBand(layout, s, e),
lineIndexAt(layout, y), lineBand(layout, i), lineTextRect(layout, i), lineBoxRect(layout, i)
LEGACY_V1: DayLayoutValues                // the e69c311 geometry, for pages made with day-page-a5x-v1.png
```

- `printedTodos` belongs to the geometry (it sizes the printed area); `printFrom` does not and lives
  on the layout definition (§3.2), so switching Next ↔ Due only needs no new template.
- Dashed lines: `TemplateLine` gets an optional `dash: [on, off]`; `DayTemplateRenderer.kt` sets a
  `DashPathEffect` when present (the only native change to the renderer).
- `RENDER_VERSION` is part of the code, so a change in how a layout is drawn (not its values) makes
  new templates too.
- `ink.ts` takes the layout; its thresholds stay absolute (dot ≤ 16 px, box ≥ 18 px), which the
  line-height floor of 56 px keeps apart. The gutter-dot rule gains the bar end (L10).

### 3.2 Settings (domain, pure)

`domain/dayPage/dayPageSettings.ts`:

```ts
interface DayLayoutDef extends DayLayoutValues { id: string; name: string; printFrom: PrintFrom }
interface DayPageSettings {
  folder: string; replaceMode: ReplaceMode; colourFeedback: boolean;
  layouts: DayLayoutDef[];                 // at least one
  weekdays: [string, string, string, string, string, string, string]; // Mon..Sun → layout id
  nextLayoutId: number;
}
```

- Parsing as today: missing or malformed keys read as defaults; an unknown weekday id falls back to
  the first layout. **Migration:** a stored `printedTodos` (0-5) becomes the Workday layout's count;
  the key is then ignored (kept, rollback-safe, as calmer-screens did with retired settings).
- `layoutForDate(settings, date)`, `newLayout(from)` (copy with a new id and "Copy of …"),
  `deleteLayout(settings, id)` (refused for the last one; its weekdays go to the first remaining).
- Ids from a counter, as note setups take theirs from `nextNoteSetupId`: `dayPage.nextLayoutId`.
  Classified per profile in `domain/profiles.ts` as `dayPage` already is.

### 3.3 A page knows its layout

- **Template file per layout version:** `MyStyle/kept-gtd/day-page-<code>.png`
  (`storage/dayPage/template.ts` `ensureTemplate(values)`, drawn when missing).
- **Registry:** `<private data>/day-page/layouts.json`, `code → DayLayoutValues`, written by
  `ensureTemplate` before the page is inserted; holds `a5x-v1 → LEGACY_V1` from the start. Entries are
  never removed (they are tiny), so a page whose template was cleaned up is still read correctly.
- **Lookup:** `supernote/noteFileApi.ts` gets `getNotePageTemplate(path, page)` (SDK
  `PluginFileAPI.getNotePageTemplate`); `storage/dayPage/pageLayout.ts` `layoutOfPage(ref)` reads
  the template name, takes the code from `day-page-<code>.png`, looks it up in the registry, and
  caches it per note and date (not page number: pages move). Unknown template → the page is not
  treated as a day page for capture (logged once), as for a page without a day keyword.
- `capture.ts`, `refresh.ts`, `rowWrites.ts`, `writeWindow.ts` get the layout from `layoutOfPage`
  and pass it on; `dayNote.ts` `startDayPage(date)` uses `layoutForDate` and its template.

### 3.4 What is printed

`domain/dayPage/printed.ts` (pure):

- `MAX_PRINTED_TODOS = 10`.
- `printedTodoEntries(entries, {from, today, tomorrow, pageSourceKey})` → ordered, filtered entries
  (L11, L13, L14): `from === 'due'` keeps due ≤ today; ordering due ≤ today, then due tomorrow, then
  the rest in their given (Daily) order; entries whose `[source::]` is this page's day source key
  (`daySourceKey`) are dropped.
- `printedLines(titles, max)` as `printedTodos` today, with the new maximum.
- `headerParts(date, refreshedAt)` → `{date, week, refreshed}` (L8).
- `meetingBars(meetings, layout)` → per meeting `{top, bottom, column}`; `column` counts the
  overlapping meetings before it (L9).

`storage/dayPage/refresh.ts`:

- `printedContent(settings, date, layout, from)` builds the aggregate **with the context matcher**:
  `contextMatcher(activeContext(settings), items, date)` from `domain/contexts.ts` (the same call
  `ui/context/useContextMatcher.ts` makes), passed to `buildDailyAggregate` (L12).
- Header: three text boxes; the date with `textBold: 1` (`buildTextboxElement` gets an optional
  `bold`).
- Meetings: per bar a geometry line (`GEO_polygon` as in `markIcons.ts`, a thin filled rectangle plus
  the start tick) and one text box with the title, `userData` `kept:day:print:bar:<i>` and
  `…:meeting:<i>` (managed as today, `replaceManaged`). The title is shortened to the slot width with
  `supernote/textboxMetrics.ts` (the measurement Note setups use for their pieces) and "…".
- Fonts from the layout; the printed todos as one text box sized to the printed area.

`storage/dayPage/rowWrites.ts`: a meeting row's replacement deletes the gutter line with the title
ink and inserts the same bar + title (shared builder `meetingBarElements(layout, start, end, title,
column, userDataPrefix)` in `refresh.ts`, so printed and written meetings can't drift). The update
dot is recognised at the bar's lower end (zone `slot`, within 30 px of the bar's bottom and its x).

### 3.5 Settings page (UI)

Built from the Note setups pieces:

| New | Built from |
|---|---|
| "Day page ›" row at the top of `NoteSetupsList` (only while `modules.dayPage`) | the "+ New note setup" row style |
| A fourth level `dayPage` in `NoteSetupsTab` | the list → setup → page layout levels |
| `screens/settings/dayPage/DayPageSettingsPage.tsx`: layouts list, the selected layout's values, "For all day pages", templates line | `NoteSetupsList` rows (`setupStyles.setupRow`, name + summary line, Delete), `NoteSetupEditor`'s two-column frame |
| `useDayPageDraft.ts`: the draft, Save / Cancel, Copy, Delete | `useNoteSetupDraft.ts` |
| `ui/StepperRow.tsx`: label, − value +, unit, hint (e.g. "19 lines", "14 hours") | the ± controls of `ui/NudgePad.tsx` (shared look) |
| Choices (From, Toolbar, Replace mode) | `CheckToggle` inline, as `DayPageSection` does today |
| Weekday chips Mo-Su per layout | `ui/FlowStateChips.tsx` chip style |
| `DayPagePreview.tsx`: renders the selected layout to `<private temp>/day-preview-<code>.png` with today's printed content as black texts in the spec, shows it with `Image` | `ui/NoteTemplatePreview.tsx`' `Image source={{uri: 'file://…'}}` |

- Preview rendering: `templateSpec(layout)` plus `previewOverlay(layout, content)` (pure, texts and
  bar lines in black) → `renderDayTemplate`; started 400 ms after the last change, the older result
  dropped (the stepper stays responsive; e-ink refresh via `useEinkRefreshOnLoad` once the image
  loads).
- Folder, replace mode and colour feedback move here from `DayPageSection`; Redraw template goes (a
  changed layout makes a new template; a missing one is drawn on demand). `DayPageSection` keeps the
  switch and the line "Layouts and settings: Note setups › Day page".
- Labels: "Day page", "Page layouts", "+ New layout", "Copy", "Delete layout…", "First hour", "Last
  hour", "Todo line height", "Printed todos", "From", "Todo font", "Meeting font", "Toolbar, kept
  free", "For all day pages", "Templates: n in use · n unused", "Remove unused…". Status-slot
  messages for refused ranges (`layoutProblem`), deleting the last layout, and the cleanup.

### 3.6 Cleanup

- `storage/dayPage/templateCleanup.ts` `scanTemplates(settings, today)`: the template files in
  `MyStyle/kept-gtd/` named `day-page-*.png`; "in use" = the template of every day page from
  today − 14 days on (pages found by keyword in this year's note, and last year's while that window
  reaches into it; `getNotePageTemplate` per page) plus the current layouts' templates. Result
  `{inUse, unused}`.
- **Remove unused…**: the status-slot confirmation names the count and the folder; then
  `ensureFileDeletePermission(<that text>)`, then a new native `deleteDayTemplate(path)` (or
  `deleteKeptFile` extended) that refuses anything but `MyStyle/kept-gtd/day-page-*.png`.
  DEVELOPMENT-POLICY §3 ("Deletes") and `docs/dev/inkhub-listing.md` / PRIVACY.md get the new rule.
- **Remove Kept's data** (`domain/dataRemoval.ts`): a kind `dayPage` - "Day page templates and
  capture record", where "MyStyle/kept-gtd and the plugin's private folder", default on, only when
  present; storage removes the templates with the same native call and the record files with
  `deletePrivateDataTree`. The Days notes themselves are the user's notes and are never listed.

## 4. Files

| File | Change |
|---|---|
| `src/domain/dayPage/layout.ts` | values → `computeLayout`, `layoutCode`, `layoutProblem`, functions take the layout, greys, dashes, `LEGACY_V1` |
| `src/domain/dayPage/dayPageSettings.ts` | layouts, weekdays, migration, `layoutForDate`, copy/delete |
| `src/domain/dayPage/printed.ts` | max 10, `printedTodoEntries`, `headerParts`, `meetingBars`, `previewOverlay` |
| `src/domain/dayPage/ink.ts` | layout parameter; bar-end dot |
| `src/storage/dayPage/{template,pageLayout,templateCleanup}.ts` | per-code templates, registry, lookup, scan |
| `src/storage/dayPage/{capture,refresh,rowWrites,writeWindow,dayNote}.ts` | layout from the page; context matcher; bars; header |
| `src/supernote/noteFileApi.ts`, `noteElements.ts` | `getNotePageTemplate`; `bold` on text boxes |
| `src/supernote/fileSystem.ts`, `android/.../GtdParaFileModule.kt` | the day-template delete |
| `android/.../DayTemplateRenderer.kt` | dashed lines |
| `src/screens/settings/noteSetups/{NoteSetupsList,NoteSetupsTab}.tsx` | the link and the level |
| `src/screens/settings/dayPage/*` | page, draft, preview |
| `src/ui/StepperRow.tsx` | new, shared |
| `src/screens/settings/DayPageSection.tsx` | switch + pointer only |
| `src/domain/dataRemoval.ts`, `src/storage/dataRemoval.ts` | kind `dayPage` |
| `docs/user/day-page.md`, `docs/user/note-setups.md`, `CHANGELOG.md`, `PRIVACY.md`, `docs/dev/DEVELOPMENT-POLICY.md` | help, Experimental line, the delete rule |

## 5. Test scenarios

Pure (Jest): `computeLayout` for every toolbar side (reserved areas empty, nothing drawn there);
hour height and line count for 7-20 / 6-21 / 4-23; `layoutProblem` at the limits; `layoutCode`
stable and changing with each geometry value but not with `printFrom`; `templateSpec` greys and
dashes; `printedTodoEntries` (Next, Due only, Nothing, order, page's own todos dropped); `meetingBars`
with overlaps; settings parsing and the `printedTodos` migration; weekday fallback after a delete.

Scenarios (fake device, `__tests__/scenarios/dayPageLayouts.test.tsx`):

1. Given Workday (Mon-Fri) and Weekend (Sat-Sun), when + Page runs on a Saturday, then the page's
   template is Weekend's `day-page-<code>.png` and the registry holds its values.
2. Given a page made with layout A, when the user changes A's line height and writes a todo on the
   old page, then the row is read with A's old grid (filed, box black).
3. Given a page made with `day-page-a5x-v1.png`, when a box is drawn, then it is captured (legacy).
4. Given a context "Work" chosen on Daily, when the page is refreshed, then only work todos are
   printed; with "Due only", only due ones, overdue first.
5. Given a todo written on today's page, when the page is refreshed, then it is not printed.
6. Given a meeting written in the gutter and a dot, when it is replaced, then the gutter line and
   ink are gone and a bar + title stand at its time; a dot at the bar's end after editing the title
   updates the meeting.
7. Settings: Note setups shows "Day page ›" only with the switch on; Save / Cancel; Copy; Delete of
   the last layout refused; a 4-23 range with a top toolbar shows the reason and isn't saved.
8. Cleanup: three templates, one used by a page of the last 14 days, one current, one old → "1
   unused"; Remove deletes only that one after the confirmation; Remove Kept's data lists the kind.

## 6. Device checklist

1. Guides, ticks and half-hour dashes are visible but lighter than ink.
2. Toolbar left / top / bottom: nothing Kept draws lies under the toolbar or the page bar (check
   the top-toolbar case: where is the page bar?).
3. Preview matches the page made with the same layout.
4. A 6-21 page with 64 px lines: boxes and dots still told apart; meetings readable.
5. A meeting written and replaced looks like a printed one; the update dot at the bar's end works.
6. Delete a day template by hand, open an old page that used it: does the background stay (stored in
   the note) or vanish? The cleanup's confirmation text follows the answer (§8).

## 7. Order of work (steps for the session on PR #15)

- **L-A** Layout as a value: `layout.ts`, `ink.ts`, tests; greys and dashes (renderer); registry,
  per-code templates, `getNotePageTemplate`, `layoutOfPage`; capture/refresh/rowWrites/writeWindow/
  dayNote on the page's layout; legacy v1. No visible change but the greys.
- **L-B** Settings model and migration; printed todos (from, context, order, not twice, max 10);
  header; meeting bars for printed and written meetings, bar-end dot.
- **L-C** Settings page (link, level, list, editor, StepperRow, preview), Features pointer; cleanup
  and Remove Kept's data; help pages, CHANGELOG, PRIVACY, policy line; scenarios §5.
- → device stop with §6, then the PR as planned.

## 8. Open points

- **Top toolbar:** does the page bar stay at the bottom? (L4 assumes yes; one look on the device.)
- **Deleted template:** whether NOTE keeps a copy of a page's background (§6 item 6). If not, the
  cleanup's question says "Pages older than 14 days lose their lines; your writing stays."
- **Exact reserved sizes:** 90 / 100 / 120 px are measured from two screenshots; they are constants in
  `layout.ts`, adjustable after the device stop.

## 9. As built

Built in three steps on PR #15 (L-A layout as a value, L-B settings model and what is printed, L-C
settings page, cleanup and docs). Where it differs from §3:

- **Quarter-hour floor:** 6 mm per quarter hour would refuse the default 7-20 page (about 3 mm).
  `MIN_QUARTER_PX = 19` (about 2 mm); `layoutProblem` says "Less than 2 mm per quarter hour: show
  fewer hours." 4-23 with a top toolbar is refused, 5-23 is not.
- **Line height:** `LINE_PX_RANGE` 54-90 px (6-10 mm at 9 px/mm), not 56-96; the editor steps in
  0.5 mm (`px = round(mm × 9)`). Fonts step by 2.
- **Layout code:** every value is in the code, `meetingFont` too (a different font is a different
  template only when drawn differently, but one rule is simpler). `a5x-v1` is never computed:
  `layoutCode(LEGACY_V1)` gives an `a5x-<hash>` code, and `a5x-v1` names only the e69c311 template
  in the registry. The hash is a polynomial hash modulo the largest 32-bit prime (no bitwise
  operators, ESLint).
- **Capture:** the pen-up handler can't classify synchronously any more (the layout needs a host
  read), so each stroke is one queued job `dayPage.stroke` (order kept); the open note's layout is
  cached per note and page and checked again in the signal step.
- **Bar columns:** a meeting gets the smallest column none of the earlier overlapping meetings
  uses; columns are computed over all of the day's meetings, written ones too, so printed and
  written bars never stand on each other. The bar-end dot (L10) is any dot-sized stroke in the bars'
  strip at the slots' left (`barStrip`), so an i-dot in a title is never one.
- **Replacement of a written meeting** removes the gutter line, the title ink and the dot, and
  writes the shared `meetingBarElements`. `readRowBox` reads a shortened title ending in "…" that
  matches the row's start as the full title, so a shortened title isn't taken as an edit.
- **"From"** is taken from the weekday's current layout when a page is refreshed (not stored on the
  page); the geometry stays the page's own.
- **Header and printed-area rects** live in `printed.ts` (`headerRects`, `printedRect`), shared by
  `refresh.ts` and the preview overlay.
- **Settings page:** the right column has two mini tabs, **Layout** and **For all day pages**, so
  both fit the A5 X upright without scrolling; folder, replace mode and colour feedback are part of
  the draft and stored with **Save** (before they were stored on each tap). Layout list rows are
  plain rows (few layouts; no pager). Days are given to a layout by tapping its chip; a day always
  has one layout, so a chip can't be switched off. "+ New layout" starts from the defaults, named
  "Layout n".
- **Preview:** drawn once per layout code and session into the private temp folder
  (`day-preview-<code>.png`), so a layout looked at again shows at once; Image caching by path can't
  show a stale picture.
- **Cleanup:** when a Days note can't be read, the scan offers nothing for removal. The question
  says "pages older than 14 days may lose their printed lines" until §6 item 6 is answered on the
  device.
- **Remove Kept's data, kind `dayPage`:** the templates and the whole `day-page` folder in the
  private data folder (capture record and layout registry); the private-data kind leaves that
  folder to it. Only listed when present.
- **Migration:** a stored `printedTodos` becomes the first layout's count; the key stays stored. No
  CHANGELOG Upgrade note: the Day page has not been released yet.
- **Redraw template** is gone (`ensureTemplate` draws a missing template; `dayTemplateDrawnText` went
  with it).
