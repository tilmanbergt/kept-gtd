# Technical design: Day page

Status: **approved** (2026-12-16), re-based on 0.26.0. Release 0.27.0, behind the module
switch `modules.dayPage` (off by default, Experimental). Requirements: `docs/dev/history/requirements-day-page.md`
(R1-R19, §2-§3); board: Design canvas "Kept day page". Focus: reuse what Kept and Manuscript already
have, and keep the new parts small, pure where possible, and testable.

Code base read for this version: `tilmanbergt/kept-gtd` main at `Next version 0.27.0` (0.26.0
released: calmer screens, Quick Add redesign, Writing help) and `tilmanbergt/manuscript` main
(2026-12-14).

## 1. Shape of the solution

Four parts, each usable and testable on its own:

| Part | What it does | Runs |
|---|---|---|
| A. Day note | Template PNG, yearly note, one page per day found by keyword, Kept's printed elements | in Kept's view (Daily, write window) |
| B. Capture | Pen-up listener, classify strokes, recognise a committed row, file it, restyle the commit stroke | headless (view closed) and with the view open |
| C. Write-back | Replace ink by a text box (dot / immediately / on open), re-read edited boxes (dot / on open), refresh printed elements | host queue, at safe moments |
| D. Kept UI | Page pill in Daily's day panel, day-page marks in Daily's Inbox tab and the marks screen, the source line on the todo card, Settings, help | Kept's view |

Everything is behind `modules.dayPage` (`domain/features.ts`, next to `closeOut`), default
`false`. Off means: no listener is registered, no pill is shown, existing pages and data stay.

## 2. Reuse map

### 2.1 From Kept (used as they are, or extended in place)

| Existing | Used for | Change |
|---|---|---|
| `supernote/noteFileApi.ts` (`createNote`, `insertNotePage`, `insertKeyWord`, `getKeyWords`, `getElements`, `insertElements`, `deleteElements`, `createElement`) | day note and page, Kept's elements, reading text boxes | none |
| `storage/sharedNotePages.ts` `insertItemPage(file, keyword, template, date)` | appending a day page in date order, with the day template; finding it by keyword | none - it already takes a MyStyle template path, as the Note setups' backgrounds do |
| `domain/keywordLength.ts` `fitKeyword` | the page keyword `2026-12-15 day` | none |
| `supernote/noteElements.ts` `buildTextboxElement` + `supernote/textboxMetrics.ts` | header, meeting boxes, printed todos, written-back rows | none |
| `storage/meetingNoteContent.ts` pattern "managed elements by `userData`, delete stale, insert new" | refreshing Kept's elements on the page | extract the generic part (§2.3) |
| `supernote/strokeRecognition.ts` `recognizeStrokes(strokes, '', size, page)` | recognising a row from stored strokes | none |
| `domain/marks.ts` (`StoredStroke`, `PageSize`, `strokeBounds`, `joinInReadingOrder`) | the row's strokes, same format as mark data v2 | none |
| `storage/marks.ts`, `storage/markData.ts`, `storage/markStore.ts` | day-page marks (R18) | a creator from strokes and a mark source (§6) |
| `supernote/markIcons.ts` (modify with one retry on 105, `saveCurrentNote`) | restyling the commit stroke, writing the tick | extract `supernote/pageEdits.ts` (§2.3) |
| `screens/CaptureScreen.tsx`, `ui/capture/MarksColumn.tsx` | processing day-page marks | picture from strokes when there is no PNG (§6.3) |
| Daily's Inbox tab (`screens/daily/InboxList.tsx` with `marksReturnTo="daily"`, `screens/daily/useInboxCard.ts`), `domain/inboxCount.ts` | day-page marks show and count there with the lasso marks | none expected; a mark's source decides its finishing (§6.2) |
| `storage/itemMutations.ts` `addTaskToDestination` / `addMeetingToDestination` (the add path of `ui/useEntryActions.ts`), `mutateEntryTasks` / `mutateEntryMeetings` | filing and updating items | none; headless context see D2, D3 |
| `domain/abbrev.ts` `resolveAbbrevFileTarget` | a tag in the row picks the Project/Area, as in Quick Add | needs the item list headless (D3) |
| `domain/markdown.ts` `stripSpaceAfterHash`, `deriveTaskFields`, `deriveMeetingFields`; `domain/captureText.ts` `prepareCaptureText`; `storage/learnedTagFixes.ts` `getLearnedFixesSync` | normalising recognised text exactly as Quick Add and Capture do (R10a) | none |
| `domain/provenance.ts` `applySource`, `sourceKey`, `sourceLabel`, `resolveSource`; `ui/itemCard/useTodoCard.ts` `resolveTodoSource` | a day-page todo's origin `[source::]`, shown and opened from its card | learns the day anchor (§3.4) |
| `storage/dailyAggregate.ts` `buildDailyAggregate`, `dailyEntryDate` | the meetings and printed todos of a day (R5) | none |
| `ui/HomeNotebookButton.tsx` (labeled pill), `ui/icons.tsx` `NotebookIcon` | the Page pill | generalise the pill (§3.3) |
| `ui/DayMeetingsPanel.tsx` (`compact`, `MiniTabs` `trailing` with `LayoutSwitch`) | where the pill sits on Daily | a `dayAction` prop rendered left of the layout switch (§7.1) |
| `domain/returnContext.ts`, `storage/returnRecord.ts` | knowing Kept was opened from a day page | a landing variant for day pages |
| `domain/features.ts` modules, `domain/profiles.ts` | `modules.dayPage`, `dayPage` settings | add the key and classify the settings (per profile) |

### 2.2 From Manuscript (ported, kept close to the original)

Same `sn-plugin-lib` (0.2.3) in both plugins.

| Manuscript | Kept | Notes |
|---|---|---|
| `supernote/penUpListener.ts` | `supernote/penUpListener.ts` | as is (keyed handlers, `event_pen_up`, life events) |
| `domain/hostQueue.ts` (+ tests) | `domain/hostQueue.ts` | as is; pure, no timers |
| `supernote/penUpStrokeRead.ts`, `domain/penCoordinates.ts` (+ tests) | same paths | points by uuid, EMR → page pixels |
| `domain/penUpRecord.ts` (+ tests) | `domain/penUpRecord.ts` | trimmed to what Kept needs: add, find by page+number+rect, strokes since |
| `domain/pageWriteGate.ts` (+ tests) | `domain/pageWriteGate.ts` | keeps the write window (§5) and capture jobs from interleaving page writes |

Each ported file starts with one line naming its Manuscript origin, so a later fix can be carried
over. A shared package is a later step (D15).

### 2.3 Two small extractions in Kept (no behaviour change)

- **`supernote/pageEdits.ts`:** `modifyElements(path, page, elements)` (one retry on 105, as
  `markIcons.ts` does today), `saveNote()` (treats `result: false` as failed, Manuscript's
  `saveSucceeded`), `replaceManaged(path, page, prefix, elements)`. `markIcons.ts` and
  `meetingNoteContent.ts` switch to it; the day page uses it.
- **`domain/managedElements.ts`:** `isManaged(userData, prefix)`, `managedUserData(prefix, role, id)`.
  Today the prefix logic lives separately in `meetingNoteBlock.ts` and `marks.ts`
  (`gtdpara:mark:`); the day page adds `kept:day:`.

### 2.4 The fake device

The scenario tests run on `test-helpers/fakeDevice/`. It has notes with pages, keywords and
elements, but no pen-ups, no element modification and no recognition. Step 1 (§10) adds:
`event_pen_up` emitted by a test helper `penUp(page, strokes)`, `modifyPageElements` /
`modifyElements` (colour and thickness of an element), `recognizeStrokes` returning a text the test
sets per stroke group, and the current file path. Then every flow below has scenario tests.

## 3. New code

Layers as today: `domain/` pure with Jest tests, `storage/` orchestration and files, `supernote/`
SDK calls, `ui/` and `screens/`. New files belong to a new feature area `day-page`
(`scripts/test-areas.json`), with its help page `docs/user/day-page.md`.

### 3.1 domain/dayPage/

| File | Content |
|---|---|
| `layout.ts` | The zone map (A5X portrait, hours 7-20, 112 px per hour, 14 writing lines of 88 px), `zoneOf(rect)`, `slotTimeAt(y)` (15-min snap), `lineIndexAt(y)`, `lineBand(i)`, `slotBand(start, end)`. Constants only here; `templateSpec()` (what the native renderer draws) and the tests are built from them. |
| `ink.ts` | `classifyStroke(rect, points, zone, colourState)` → `box \| gutterLine \| dot \| ink \| trail`; `gatherRow(lineIndex, record, ownedNums)` and `gatherSlot(top, bottom, record, ownedNums)` (stroke centre decides); `isTooLittle(text, strokeCount)` (R8: empty, or < 3 chars with > 5 strokes). |
| `rows.ts` | The commit state machine, pure: `received → recognised → replaced`, `received → tooLittle (→ mark)`, `recognised → updated`, plus `failed`. Each transition returns the page edits and item writes to perform, so the storage layer only executes them. |
| `text.ts` | `normaliseRowText(raw, learnedFixes)`: `prepareCaptureText` + `stripSpaceAfterHash` + learned tag fixes (the "read as #lena" corrections the user made in Quick Add). One function, so Quick Add, Capture and the day page can't drift. Unknown tags stay as written (R10a). |
| `printed.ts` | `printedTodos(aggregate, max)` (Daily's rule, at most 5, "+ n more"), `headerText(date, refreshedAt)`. |
| `pageRef.ts` | `dayKeyword(date)` via `fitKeyword`, `dayNoteName(year)`, `daySourceKey(noteKey, date)`. |

### 3.2 storage/dayPage/

| File | Content |
|---|---|
| `template.ts` | `ensureTemplate()`: renders `MyStyle/kept-gtd/day-page-a5x-v1.png` from `layout.ts`'s spec via the native renderer when missing or older; used by "+ Page" and Settings → Redraw template. |
| `dayNote.ts` | `ensureDayNote(year)`, `findDayPage(date)` (keyword), `startDayPage(date)` (`insertItemPage` + header/meetings/printed via `refresh.ts`), page↔date map per note, cached per session. |
| `capture.ts` | The pipeline (§4): owns the pen-up handler and the host queue jobs; executes what `rows.ts` decides. |
| `record.ts` | The capture record: in memory, written to `<pluginDir>/day-page/record-<year>.json` on life events and after each finished job (small file). Holds each row's state, strokes, item reference and, for meetings, the link to the page (Q2). |
| `refresh.ts` | The write window (§5): pending replacements, managed elements, re-reading Kept's text boxes. |
| `filing.ts` | Turns a recognised row into a todo or meeting and writes it through `addTaskToDestination` / `addMeetingToDestination` (or `mutateEntry*` on a re-commit), headless-safe (D2, D3); a todo gets `[source::]` with the day (§3.4). |

### 3.3 ui/

| File | Content |
|---|---|
| `ui/NotebookPill.tsx` | Generalised from `HomeNotebookButton`'s labeled variant: icon, label, `plus`, `inverted`. `HomeNotebookButton` uses it too. |
| `ui/dayPage/DayPagePill.tsx` | The Page pill (states on the board, "The Page pill"): **Page**, **+ Page**, **opening…**, **‹ Page** when Kept was opened from the day page. |
| `ui/dayPage/useDayPage.ts` | `{exists, opening, cameFromPage}` for the shown date; actions `open()` (refresh, then open), `start()`. |
| `ui/capture/StrokePicture.tsx` | SVG of a mark's stored strokes (`react-native-svg`, already used by `icons.tsx`). |
| `screens/settings/DayPageSection.tsx` | Folder, replace mode, printed todos, colour feedback, Redraw template; on Settings → Features next to the module switch. |

Template rendering (D10): **in the plugin**. A small native method `renderDayTemplate(spec, outPath)`
next to `PdfModule.kt` (which already draws with Android's `Bitmap`/`Canvas`) draws lines, slots,
gutter and labels from the spec `layout.ts` builds. v1 calls it with the fixed A5X / 7-20 spec when
the template file is missing or its version is older. One source of truth, no checked-in PNG; a
Jest test checks the spec against the zone map.

### 3.4 The source of a day-page todo (Q1)

A todo written on the day page gets `[source:: Days/Days 2026@2026-12-15]`: the note's key as
`sourceKey` builds it, then `@` and the day. `#` can't be the separator: `normalizeMeetingKey`
removes it, because Obsidian reads `#…` inside a field as a tag.

- `domain/provenance.ts`: `sourceKey` keeps an `@<ISO date>` suffix; new `splitSourceKey(key)` →
  `{note, day | null}`; `sourceName` and `sourceLabel` show a day source as `↳ from 15.12. page`
  (date via `domain/dateFormat.ts`); `resolveSource` compares the note part.
- `ui/itemCard/useTodoCard.ts`: a day source opens the note at the page found by `dayKeyword(day)`
  (the same lookup as `findDayPage`); a missing page opens the note and says so in the status line.
- A key without `@<date>` behaves as today. Only a trailing `@` plus a valid ISO date counts, so a
  note whose name contains `@` elsewhere is unaffected.

A meeting from the day page gets no field (Q2): its link lives only in the capture record.

## 4. Capture pipeline (headless)

Registered in `index.js` next to the "Mark for later" listener, because App may not be mounted.
Only when `modules.dayPage` is on (read once from settings at start and on change).

1. **Pen-up handler (synchronous, tiny):** for each payload element: skip trails (thickness 200)
   and non-strokes except type 700 (a converted shape is still a stroke the user drew); add to the
   record (page, number, rect, colour, time); if the rect lies in the box margin or gutter or is
   dot-sized, queue `classify` on the host queue. Ordinary writing in a capture zone queues only a
   point read (needed later for recognition).
2. **classify job:** read points (`penUpStrokeRead`); `classifyStroke`; for a possible commit,
   check the note once: `getCurrentFilePath` is a Days note and `findDayPage` knows the page
   (cached per note path). Not a day page → done, nothing touched.
3. **commit job** (box / gutter line), with the page-write gate held around page edits:
   restyle dark grey (`pageEdits.modifyElements` + `saveNote`) → `gatherRow` / `gatherSlot` → read
   missing points → `recognizeStrokes` → `normaliseRowText` → `rows.ts` decides:
   - too little → restyle light grey → create a day-page mark (§6) → record;
   - else `filing.ts` writes the item (to the Project/Area its tag names, else the Inbox; on a
     re-commit the row's existing item is updated) → restyle black → record.
4. **dot job:** `rows.ts` decides from the box state: black with ink → replacement (§5.1, unless
   the mode is "when Kept opens"); ticked → update (read that row's text box, compare, write);
   light grey or unknown → ignore.
5. Every job is idempotent on its record entry, so a job that was cut off (process ended) is rerun
   by the write window.

Timing: recognising a row takes a few seconds, depending on the number of strokes (Manuscript's
measurements: around 5 s); the dark-grey box shows it is in progress.

## 5. Page writes (C)

### 5.1 Replacing a row

Save → delete the row's strokes and the dot (`deleteElements`, numbers re-read by place right
before, because numbers change) → insert a text box (`buildTextboxElement`, `userData`
`kept:day:row:<id>`) and a tick geometry (as `markIcons`' check polygon, `kept:day:tick:<id>`) →
save. The deleted strokes stay in the record, so "Show original" can be added later.

Strokes written on the page while the insert and save run (about 2-3 s) can be lost (Manuscript
finding). This is accepted (S3): the user gave the signal with the dot and can pause for that
moment; the help page says so.

### 5.2 The write window (Kept's view opens)

`refresh.ts`, started from a hook on the plugin's "view shown" life event in App, behind the status
line; Daily renders at once:

1. flush the record; rerun cut-off jobs;
2. pending replacements (mode "when Kept opens", failed ones);
3. today's page only: `replaceManaged` for header, meeting boxes, printed todos;
4. read Kept's row text boxes on today's page; changed text → update the item if its line is
   unchanged in its `.txt`, else Kept wins (rewrite the box) and the status line says so (R17);
5. retry failed filings (D2) with the normal conflict dialog.

Page writes need the day note to be the open note (as `runPendingIconChanges` requires). The day
page is brought up to date when it is opened from Kept (the Page pill: refresh, then open, D7) and
in the write window when Kept opens over the day page. Opened from another note, its pending work
waits.

## 6. Day-page marks (R18)

### 6.1 Creating

`storage/marks.ts` gets `createMarkFromStrokes({notePath, page, strokes, pageSize, source})` next
to `createMarkFromLasso`: same `## Marks` line (Inbox owner), same mark data file (version 2
strokes, `recognizedText: ''`), no picture file, no bookmark insert. The mark's source
`{kind: 'day', date, line}` is kept in the mark data file only; the `## Marks` line format is
unchanged (D12).

### 6.2 Finishing

`finishMark(open, change)` chooses by the mark's source:

- lasso marks: today's `changeMarkIcon` (bookmark → check / removed);
- day marks: Save → `rows.ts` "recognised" with the typed text (filed, box restyled black,
  replacement per mode, pending if the note isn't open, reusing the pending-change file); Discard →
  the row is settled, the box stays light grey.

A successful re-commit of the same row finishes its open mark by itself.

### 6.3 Where they show

Day-page marks are open marks like the lasso ones: they appear in Daily's **Inbox** tab (the marks
card, count included) and on the marks screen, which returns to Daily (`marksReturnTo="daily"`).
`MarksColumn` and the capture panel show `StrokePicture` when a mark has strokes but no PNG.

## 7. UI changes in existing screens

### 7.1 Daily

- `DayMeetingsPanel` gets `dayAction?: React.ReactNode`, rendered in the `MiniTabs` `trailing`
  slot left of the `LayoutSwitch` (compact mode only; Week and Month don't pass it).
- `DailyView` passes `<DayPagePill date={shown date} />` for the Today and Tomorrow tabs when
  `modules.dayPage` is on; the Google tab shows no pill.
- Meetings from the page look like any other meeting (Q2).

### 7.2 Todo card

The grey origin line shows `↳ from 15.12. page ›`; a tap opens that day page (§3.4).

## 8. Settings

`domain/settings.ts`: `dayPage: {folder: string; replaceMode: 'dot' | 'immediate' | 'onOpen';
printedTodos: number; colourFeedback: boolean}` with defaults `Note/Days`, `dot`, `5`, `true`;
`modules.dayPage` default `false`. Parsed like the other settings (missing keys → defaults);
classified per profile in `domain/profiles.ts`. `colourFeedback: false` skips every restyle (the
fallback if restyling misbehaves on some firmware).

## 9. Tests

- Jest (domain): `layout` (zones, snapping, line bands), `ink` (classification and gathering on
  stroke fixtures, incl. descenders and a box drawn before the text), `rows` (every transition),
  `text` (same results as Quick Add for the same input, learned fixes), `printed`, `pageRef`,
  provenance with a day source; ported Manuscript tests.
- Scenario tests on the extended fake device (§2.4), at least: start today's page from the pill;
  write a row + box → filed to the Inbox, box black, `[source:: …@date]`; a row with a project
  abbreviation → filed there; a gutter line → meeting at the snapped time; too little → light
  grey + mark in the Inbox tab, Save from the marks screen files it; dot → text box replaces ink;
  edited text box + dot → item updated; edited in both → Kept wins with a status line; the card's
  origin opens the day page; module off → no listener, no pill.
- Device test per step (§10); first version also checks the open points in §11.

## 10. Order of work

1. Extractions §2.3, ports §2.2, fake device §2.4 - no behaviour change (existing marks and note
   setups still work).
2. Part A: layout, native template renderer, day note, Page pill and `dayAction`, refresh of
   printed elements, settings and module switch.
3. Part B: pen-up pipeline, text, filing with the day source, colour states, record.
4. Part C: replacement and update by dot, write window.
5. Part D: day-page marks (create, finish, stroke picture), todo card origin, help page
   `docs/user/day-page.md`, CHANGELOG (Experimental), promises check.

## 11. Decisions

Requirements and design decisions (2026-12-15/16):

- **D2** headless writes only without a clash; a clash waits for the write window and its normal
  dialog.
- **D3** usually everything is reachable headless; a small abbreviation index
  (`<pluginDir>/abbrevs.json`, written whenever the cache is built) is kept anyway, for speed.
- **D6** a page is a day page only by its keyword; pages inserted by hand are ignored.
- **D7** the day page is brought up to date when opened from Kept (§5.2).
- **D9** deleting the ink on a dot is fine: the dot is a clear signal.
- **D10** the template is rendered in the plugin (§3.3).
- **D11** only Kept's meetings are printed.
- **D12, D14, D15, D16, D17** as proposed: mark source in the data file; tomorrow's page refreshed
  once it is today; Manuscript files copied with origin lines; grey colour codes as constants in
  `ink.ts`; a re-drawn box matched to its row by line on the same page.
- **Q1** a todo's source names the day (§3.4). **Q2** a meeting gets no "from page" mark.

Spike S1-S5 (2026-12-16): no separate spike build.

- **S1** restyling an existing stroke works (other plugins change colour and width of what is
  drawn); `colourFeedback` remains the switch if it doesn't on some firmware.
- **S2** recognition takes around 5 s, depending on the number of strokes (Manuscript).
- **S3** strokes written during a replacement can be lost; accepted, the user can pause (§5.1).
- **S4** pen-ups after a reboot before Kept's first open: expected to work, slow at first; checked
  with the first version.
- **S5** templates for new pages: Kept already inserts pages with a MyStyle template
  (`insertItemPage`, Note setups' backgrounds).

Open, checked on the device with step 3:

- Restyling while the user keeps writing: Manuscript once saw the NOTE app crash when strokes were
  modified during writing. The restyle runs on the host queue inside the page-write gate, right
  after the commit stroke's pen-up; if it still crashes, restyle only after a short quiet moment
  (next pen-up gap) or turn `colourFeedback` off by default.

## 12. As built

Stage A (A1-A6):

- **Extractions (§2.3).** `domain/managedElements.ts` (`isManaged`, `managedUserData`,
  `parseManagedUserData`) is used by marks and note pieces; `supernote/pageEdits.ts` holds
  `retryOnBusy`, `modifyElements`, `saveNote`, `deleteManaged` and `replaceManaged`, used by
  `markIcons.ts` and `meetingNoteContent.ts`. `replaceManaged` gained an `inOpenNote` mode
  (save → delete → insert page-level → save) next to the file-level one; `noteFindability`'s
  `staleManagedNums` takes the "is ours" test as a parameter.
- **Ports (§2.2).** `penUpRecord.ts` is trimmed to what the day page uses; `strokesSince` leaves
  out only lasso trails (shapes count as ink). `penUpListener.ts` logs through `utils/log`.
- **The yearly note's first page.** `createNote` makes a note with one page; that page becomes the
  year's first day page (keyword written onto it) instead of inserting a second page and leaving
  a blank page 0. A note left with one page and no keyword (an interrupted start) is reused.
- **Meeting "boxes"** are non-editable text boxes in the meeting's slot band (`slotBand`, one hour
  without an end); `buildTextboxElement` has no frame option, so no outline is drawn.
- **Template.** The version is in the file name (`day-page-a5x-v1.png`); an older version's file
  is left in place, not deleted.
- **Refresh on open** (§5.2 step 3) is in stage A already (`storage/dayPage/writeWindow.ts`,
  called by App after the cache refresh): only when the open note is this year's day note.
  The other write-window steps follow in stage C.
- **‹ Page** is decided by where Kept was opened from (the launch note and its current page),
  not by the return record, so it also shows when the page was opened by hand.
- **Help list.** `day-page.md` is the 28th row of the help's page list; the fit test's limit went
  from 27 to 28 rows (~1140 of ~1243 dp).
- **Files.** No format change in stage A: settings gain `dayPage` and `modules.dayPage` with
  defaults; nothing is written to data files.

Stage B (B1-B4):

- **Rows are keyed by day, not page** (`rowId(kind, date, place)`): page numbers move when an
  earlier day's page is inserted. A row's item is found again by its owner and its text as Kept
  wrote it (`ItemRef`), the way `mutateEntry*` finds entries.
- **A box on an empty line waits** (state `waiting`); a dot in it commits once the line has ink.
  The design's "box before text" case is covered this way and by gathering by place, not time.
- **Strokes come from the in-memory pen-up record**, tied to their note by a job that asks the
  open note once per life event. Ink written before the process started (S4, after a reboot) is
  not known to a box drawn later; such a row reads as too little or empty. Checked on the device.
- **No abbreviation index file (D3).** Filing builds the cache when it is missing (once per
  process) and reads the target file fresh before writing, so writes build on what is on disk.
  Without Kept's view no conflict question can be shown: `askWriteConflict` then keeps the file,
  the row fails and is retried by the write window (D2).
- **Learned tag fixes** are applied through a new pure `applyLearnedFixes` in
  `domain/writing/tagCheck.ts` - the same findings Quick Add applies visibly.
- **Restyle** reads the page's elements, changes the stroke's pen colour, modifies page-level and
  saves, inside the page-write gate; `colourFeedback: false` skips every restyle.
- **`closeMark`, `replace` and `readBack`** effects are carried out from stage C on (below).

Stage C (C1-C3):

- **Replacement** (§5.1) deletes the row's ink, the dot and - for a todo - the box the user drew,
  by place (`pageEdits.replaceStrokes`: save, delete page-level, insert, save), and inserts one
  editable text box (`kept:day:row:<id>`, font 30). A todo's text is written like the printed
  todos, `☐ Call Lena`, from the box margin on; a meeting's starts with its times and keeps its
  gutter line. No tick (the design's tick polygon was dropped on the device test: a tick reads as
  "done"). Read back, a leading `☐` is ignored; a dot in the margin in front of the text box reads
  it again. Text boxes are rewritten by their exact marker: one row's id can start another's
  (`…-l1`, `…-l12`).
- **A re-commit or a page edit updates the item** (`mutateEntry*`, as §3.2 says), and when its
  text now names another Project or Area by abbreviation, moves it there (`entryMove`'s
  `moveTask`/`moveMeeting`, abbreviation left out). Without a screen nothing can be confirmed: an
  item with a note of its own is then not moved but updated where it is (found on the device: a
  meeting whose `#FAM` was read only on the second commit stayed in the Inbox with the tag).
- **Kept wins (R17).** An edit is taken while the item still reads as Kept wrote it. Otherwise
  the write window looks up Kept's version - a todo by its day source among the todos no other
  row of that day holds, a meeting by its day and start - and writes it into the box; when that
  isn't exactly one, the box is left and only the status line speaks.
- **Write window** (§5.2) runs on the capture's host queue (never between a capture job's page
  calls) and goes through all rows of the open day note; reading text boxes back is today's page
  only. A row cut off during recognition runs again only while its ink is still in memory (same
  process); otherwise it fails with "ink not known any more" and is committed again by a new box.
  The Page pill's printing also runs on that queue, inside the gate. Rows are keyed by the
  normalised note path.
- **Day-page marks (§6.2).** `finishMark` reads the mark's `source`: a day mark changes no icon and
  returns its row (`FinishResult.day`), which the marks screen hands to `settleDayMark`. Save sets
  the row to recognised with the saved text (`onCaptureSaved` now passes it; split rows are joined
  with "; ") and keeps the item it had - the marks screen may have filed it anywhere, so a later
  re-commit of that row files a new item. The box turns black at once when the day note is open,
  else in the write window (`pendingColour`). A re-commit that files closes the mark
  (`closeMarkQuietly`: line and data, no icon).
- **StrokePicture** draws a day mark's strokes as SVG paths (`domain/strokePicture.ts`) in the marks
  column and the capture panel; a lasso mark keeps its PNG.
- **Files.** The only format addition is `[source:: <note>@<date>]` on a todo; a key without
  `@date` behaves as before. Checked: no CHANGELOG Upgrade note is needed - an older Kept reads the
  key as a note that doesn't resolve and shows it as an unresolved source; nothing else changes in
  data files. Private files: `day-page/record-<year>.json`, and `source` in a mark's data.

After review:

- **A page's date comes from its own keyword**, read each time a row is committed (`dateOfDayPage`):
  pages move when a day is inserted, so a cached date → page map could file a row under another
  day. The write window finds each row's current page by its day's keyword before it writes; a
  stroke whose place isn't known is restyled by its number only on the page it was written on.
- **Ink is what is still on the page.** A row's ink is gathered from the record by place and then
  checked against the page's elements; an erased stroke is not read again on a re-commit. A
  stroke number stands for the newest stroke the record saw with it (numbers are reused after an
  erase); `PenUpRecord.setPoints` gives points to the newest matching entry.
- **A re-commit after a rename in Kept** finds its todo by its day source among the todos no other
  row of that day holds, instead of adding a second one. Updates build on the Inbox as just read.
- **A meeting's dot** must be within 30 px of its gutter line's lower end (the line's recorded
  end, else its end time).
- **PRIVACY.md** describes the day page: its notes and template, pen-up capture, the private record
  and that it is the one place Kept changes handwriting (colours, replacement).

After device stop 2:

- **One commit per stroke.** NOTE can announce a stroke more than once; capture ignores a pen-up
  whose uuid it has seen, and a box or gutter line with the row's own commit number at the same
  place (within `SAME_STROKE_PX`) - the box went dark grey and black twice on the device.
- **Meetings written on the page are not printed** on it again: the printed meetings leave out
  those starting where a meeting row of that page was filed (`meetingsToPrint`); a meeting moved
  in Kept since is printed at its new time.

### Multi-line todos (asked for at device stop 2)

A todo written over two or three lines is committed by one tall box down the box margin.

- **Classification** (`ink.ts`): in the box margin, a stroke at least `BOX_MIN_PX` wide and high
  is a box up to `MAX_BOX_LINES` (3) lines high; above one line's height it may be up to 7 times
  higher than wide (a thin stroke down the margin stays ink). Taller than three lines: ink.
- **Covered lines** (`linesOfBox`): every line the box overlaps by at least two thirds of its
  height, so a box only reaching into the next line commits its own line; a small box commits the
  line of its centre, as before.
- **Row**: `line` is the first line, `lines` how many (absent: one); the id stays by the first
  line. A box over any line of an existing todo row re-commits that row (R10b).
- **Ink** (`gatherRow(line, …, count)`): the strokes of all covered lines, in reading order (line
  by line, then by number). Recognition gets them in that order.
- **Dot and replacement**: a dot in the margin of any covered line belongs to the row; the typed
  text box spans all its lines.
