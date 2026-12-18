# Kept GTD — Architecture & Design Reference

> **About this document.** This is the living architecture document of Kept GTD: the vision, how
> the app is built (§2, one section per subsystem), the binding rules for every change (§3) and
> the reasons behind the main decisions (§4). It describes the code as it is now, in present
> tense: no history, no dates, no open work. Open work lives in the maintainers' internal backlog;
> how a feature came about is in its historical design under `docs/dev/history/` and in git.
> Update the affected section in the same change that alters the architecture or a rule
> (`DEVELOPMENT-POLICY.md` §6). Companions: `design-philosophy.md` (why the product behaves as it
> does), `design-device-rendering.md` (screen size, row heights, element budget).

---

## 1. Vision

Kept GTD is a small Supernote plugin that organizes work with PARA (Projects, Areas, Resources,
Archive) for filing and GTD conventions for doing. The **files themselves are the source of
truth**, not a plugin database: every Project, Area and the Inbox is a folder with one plain-text
data file that reads well in any text editor or in Obsidian, with or without the plugin. Notes
stay ordinary Supernote `.note` files next to their data. The plugin is a fast, e-ink-friendly
layer for capturing, filing, planning (day, week, month) and reviewing on top of those files.

Calendar sync (CalDAV) is out of scope because it cannot be file-native. Google Calendar and
Gmail exist only as optional, read-and-copy integrations (§2.11). Kept is built independently
from SNFolio (informed by it, not forked from it).

---

## 2. How it is built

The code is layered: `src/domain/` (pure TypeScript), `src/storage/` (file I/O, cache, all
writes), `src/supernote/` (device and native APIs), `src/ui/` (shared components and hooks),
`src/screens/` (one folder or file per screen) and `App.tsx` (shell and navigation). §3 states
the rules that keep these layers apart.

### 2.1 Screens and navigation

**Shell.** `App.tsx` renders a `StatusProvider` (§2.13) and `AppShell`. `AppShell` is keyed by a profile epoch, so switching profiles remounts the whole
shell with no state carried over (§2.12). A "Mark for later" result screen
(`ui/MarkOutcomeScreen.tsx`) can be drawn on top of everything (§2.10).

**Mode and tabs.** Navigation is three independent pieces of state, with no back stack:

- `mode`: `'loading' | 'tabs' | 'capture' | 'engage'`. `capture` shows `CaptureScreen`
  (§2.10) instead of the tab shell; `engage` shows the Engage panel (§2.7) over the note.
- `activeTab`: one of the nine tabs in `ui/TabBar.tsx` — **Projects, Areas, Daily, Week,
  Month, Inbox, Current, Review, Settings**.
- `currentItem`: the Project or Area the **Current** tab shows. Tab switches leave it alone;
  opening an item from any screen (`openItem`) sets it and switches to Current.

`TabBar` also carries the help button (in-app help, `ui/HelpOverlay.tsx`, pages generated from
`docs/user/` into `src/generated/userDocs.ts`), a profile marker for any non-default profile, the
Review tab's overdue dot (§2.8) and the one "✕ Close plugin" action. Screens have no heading, no
back button and no reload button of their own; reloading is Settings → Advanced → "Reload all
files".

**Overlays.** `screens/useAppOverlays.tsx` draws at most one overlay over the tab body, inside
`StatusFrame` (the TabBar and the status slot stay, the tab screens stay mounted underneath):
the help (`ui/HelpOverlay.tsx`), the **thread overview** (`screens/thread/ThreadOverview.tsx`)
or the **loop overview** (`screens/loop/LoopOverview.tsx`).
Opening one closes the other; a tab tap, leaving the tab shell and the overlay's own close
(help: ✕ Close; overview: "‹ <tab name>") close it, and closing requests an e-ink refresh.
Links between help pages (`[text](page.md#heading)`, `domain/markdownBlocks.ts`'s `link` spans,
anchors by `domain/helpLinks.ts`'s GitHub slug) open the page at that heading; the help keeps the
places read since it opened (`{pageId, row}`, at most 20) for its **‹ Back**, and forgets them on
close. The help generator fails on a link to a missing page or heading (`scripts/lib/userDocs.mjs`). An
overview is opened from any row through the module store `ui/overviewStore.ts`
(`openOverview({tag, ownerPath, lens})`), so no list threads props for it; useAppOverlays opens
the loop overview when the tag is a loop tag (§2.6) and the owner a cached Project or Area,
the thread overview otherwise.

**Screens.**

- **Projects / Areas** — `screens/ItemsList.tsx` (one component, `kind` prop): Active on the
  left (folder order, abbreviation after the name, filtered by the active context, §2.7), On Hold and (Projects only)
  "Done — awaiting review" on the right, each a fixed-height `PagedSection`. A "Create
  Project/Area" row creates the folder and its data file (`storage/createItem.ts`). Resources and
  Archive are neither listed nor scanned.
- **Daily, Week, Month** — the planning screens (§2.7).
- **Inbox** — no tab of its own: Daily's Inbox count tab (`screens/daily/InboxList.tsx`, the Inbox
  card `ui/itemCard/InboxCard.tsx` with File to, `screens/daily/FilePicker.tsx`,
  `screens/daily/NewProjectForm.tsx`), the same parts in Review's "Inbox to zero"; everything
  unfiltered.
- **Current** — `screens/ItemDetail.tsx`: left pane the Files pane (`ui/FileBrowserPane.tsx`);
  right pane `screens/ProjectDataPanel.tsx` with Quick Add, Todos and Meetings (the two lists in
  `screens/projectData/`). The header (`screens/item/ItemHeader.tsx`) shows the kind, a Project's
  Area, the given time this week, the abbreviation (read only) and the scope when set; the left tabs
  and the start tab follow the `show:` line (`domain/pageShow.ts` leftTabs/startTab, facts from
  `screens/item/usePageFacts.ts`, which re-renders the page only when they change); under the Files
  pane Notebook, Engage › and **⚙ Settings**: `screens/item/ItemSettings.tsx` in place of both panes, with the abbreviation editor
  (`AbbrevEditor.tsx`), the Scope (`ui/ItemScopePanel.tsx`), `StatusBlock.tsx` (status,
  close-out/archive, Assign to Area, with the Files pane while picking) and `ShowOnPage.tsx` (the
  `show:` line, `domain/pageShow.ts`; counts from `storage/pageShowCounts.ts`). The Files
  pane's first tab, open when the page opens, is **Threads** (`screens/thread/ThreadsTab.tsx`,
  §2.6): the scope's counterparts
  (New with Tend / Not, Active with signals and their threads with "+ next", Inactive folded);
  a name opens its overview, its "Filter" pill sets ItemDetail's `counterpartFilter`, which ProjectDataPanel applies to Todos and
  Meetings (`screens/projectData/counterpartFilter.tsx`, the overview's §1.2.1 predicate,
  `counterpartMatcher`) with a "<leaf> ✕" pill above Quick Add; "+ next" hands Quick Add a
  meeting seed and the thread's item as destination. Both are view state only. On an Area the
  second tab is **Projects** (`screens/area/ProjectsTab.tsx`): the assigned Projects, Active
  then a folded On hold group, each with last/next meeting, open, `#next` (or "no next action")
  and the oldest Waiting For (`storage/projectGlance.ts`'s `buildProjectGlance`); a row opens
  the Project. Under the Projects the same tab lists the item's **loops**
  (`storage/loopGlance.ts`: active by main date, New with Track, folded ideas and closed); a
  Project page has this tab as **Loops**, with its own loops only. A loop row opens the loop
  overview, 📓 the loop note, the clip its linked file. `TodosSection` groups the page's todos
  by loop (`domain/loops.ts`'s `groupTodosByLoop`), the loops first. While the Default has a
  notebook, a **Notebook** tab follows (`screens/notebook/NotebookTab.tsx`, §2.6 "Home
  notebooks") and the header has **Notebook** before **Engage ›**.
- **Review** — `screens/review/ReviewScreen.tsx` (§2.8). While a close-out is open, the Review
  tab shows `screens/CloseOutWizard.tsx` instead (§2.9).
- **Settings** — `screens/settings/Settings.tsx` (§2.12).
- **Thread overview** (an overlay, not a tab) — `screens/thread/`: everything around one nested
  tag `type/counterpart` inside the owner's scope (domain/threads.ts: the owner's Area plus its
  Projects; a Project without Area and the Inbox are their own scope). Header: back, tag, owner,
  lens switch (thread | all of the counterpart). Left: `AheadSection` (one paged list: next
  meetings, I owe, Waiting for, Relevant, with "+ Next <type>" in its header; each open todo in
  the first of Waiting for, I owe, Relevant that applies: agreed in a meeting of the lens or
  `#owe/<counterpart>` is I owe, the lens's tags alone are Relevant) above `LookingBackSection`
  (a "Since <date> · n done" row for todos done since the latest past meeting, then one two-line
  row per past meeting with agreed/done/open counts). Someday/Maybe todos are not listed: Ahead
  ends with a quiet "n someday ›" row that opens Review's "Someday / Maybe" filtered to them. Right: Quick Add, then `PastMeetingPanel`
  (the selected past meeting, the latest by default, and its agreed todos; or, for the "Since"
  row, those done todos by done date, no note button and no provenance in Quick Add). Quick Add
  presets the thread tag (the counterpart's leaf in the counterpart lens) through
  `ui/quickAdd/usePresetTag.ts`, a second part of the grey line with its own ✕.
  Data: `storage/threadAggregate.ts`'s `buildThreadOverview`, a wrapper over the pure lens
  `domain/threadLens.ts` (`threadLensContext`: scope, the lens's tags, how a todo relates); the
  "Since last time" piece, the Threads tab's filter, the tending roster and Engage's thread owners
  ask the same lens. Actions: `ui/useEntryActions.ts` (the same write paths as Daily). Detail: `docs/dev/history/technical-design-tending-threads.md`.
- **Loop overview** (an overlay) — `screens/loop/LoopOverview.tsx`: one loop in its owner. The
  thread overview's sections over `storage/loopAggregate.ts` (the thread lists limited to the
  owner and to the loop's members: `domain/loops.ts`'s `isLoopMember`, tagged or agreed in one
  of its meetings, past, running or ahead - the rule Engage uses too); header with main date, Note ›, File ›, Edit, Close loop /
  Reopen. Quick Add adds the loop's tag to new entries; Edit loads the loop itself (Quick Add's
  `editingLoop`) and saves through `storage/loops.ts`'s `updateLoop`. Detail:
  `docs/dev/history/technical-design-loops.md`.

**Kept tabs.** With "Keep tabs in memory" on (`settings.keepTabsAlive`, default on), Daily,
Week, Month, Current, Projects and Areas stay mounted after their first visit, hidden with
`display: 'none'` (`ui/KeepAliveTab.tsx`); Inbox, Review and Settings mount only while visible.
`ui/screenActivity.ts` tells a kept screen whether it is showing (`useScreenActivity`,
`useOnScreenShow`, `useOnScreenHide`). Leaving a kept tab saves and closes an open Quick Add edit,
dismisses the keyboard and withdraws its screen-scoped status messages; drafts and view state
stay. Coming back, cache subscriptions catch up (they pause while hidden), the settings are the
snapshot's (§2.12) and one e-ink refresh is requested. "Reload all files" drops all kept tabs
(`ui/keepAliveStore.ts`'s `dropKeptTabs`). Design detail:
`docs/dev/history/technical-design-keep-tabs-alive.md`.

**Opening and reopening (`reorient`).** The sidebar button (`SIDEBAR_BUTTON_ID`) opens the
plugin on any open note or document. The JS instance stays alive while the plugin is hidden, so
`reorient()` runs on mount *and* on every sidebar press. It loads settings, starts the
incremental cache refresh (§2.3, not awaited) and asks the pure `domain/returnContext.ts`'s
`decideLanding` where to land, in this order:

1. **resume** when the open note is the one Kept itself opened last (recorded by
   `supernote/fileSystem.ts`'s `openPath` into the memory-only `storage/returnRecord.ts`, valid
   for 12 hours): the tab shell stays exactly as it was; Current is pointed at the note's item
   unless Current is on screen;
2. the open note's **enclosing Project/Area** (`domain/settings.ts`'s `findEnclosingItem`, which
   walks up through subfolders such as `Meetings/`): Current;
3. otherwise **Daily**.

A record that no longer matches is cleared. Detail:
`docs/dev/history/technical-design-return-to-origin.md`.

**Lasso buttons.** `index.js` registers the lasso-toolbar buttons "Capture Todo/Meeting"
(`LASSO_BUTTON_ID`) and "Mark for later" (`MARK_BUTTON_ID`, handled in `index.js` itself without
showing the plugin, §2.10). App's button listener switches to `mode: 'capture'` for the capture
button. `sn-plugin-lib` replays the last button event to a newly registered listener, so on a cold
start the capture event can arrive while `reorient()` is still awaiting; the listener is
registered before `reorient()` and sets `routedByLassoButtonRef` synchronously, and `reorient()`
checks that ref before changing `mode` or `activeTab`. A `captureNonce` state value is
`CaptureScreen`'s `key`, so every capture remounts the screen and reads the new selection.

**Engage button.** `index.js` registers a second sidebar button, **Engage** (`ENGAGE_BUTTON_ID`).
App's listener sets `routedByEngageButtonRef` (the same race guard as the lasso branch) and asks
`ui/engageStore.ts` for a panel (`requestEngage({via: 'button'})`); "Engage ›" on ItemDetail,
LoopOverview and ThreadOverview (`ui/EngageButton.tsx`) asks the same store with its owner. App
switches to `mode: 'engage'` and keys `screens/engage/EngageOverlay.tsx` on the store's nonce, so
every request opens a fresh panel. The Engage button never goes through `reorient()`; the
Kept GTD button switches a hidden Engage panel back to the tabs at once, then reorients. Process
marks opened from the panel (`MarksReturnTo` `'engage'`) returns to it.

### 2.2 Data model and file format

**Folders and identity.** Under the base root (default `/storage/emulated/0/Note`) live the four
PARA folders (default `1 Projects`, `2 Areas`, `3 Resources`, `4 Archive`). Each Project or Area
is a folder holding one data file, `project.txt` or `area.txt`. The folder *is* the identity: no
synthetic ids, renaming the folder renames the item. The Inbox is a folder under Areas (default
`2 Areas/0 Inbox`, setting `inboxFolder`) holding `Inbox.txt`; it is never listed or scanned as an
Area. `domain/settings.ts`'s `resolvePaths` turns settings into `ResolvedParaPaths`
(`base`, `projects`, `areas`, `resources`, `archive`, `inboxFolder`, `inbox`). The extension is
`.txt`, not `.md`, so nothing treats it as a specific Markdown dialect; the content is
Obsidian-flavored Markdown, and a rename to `.md` would make Obsidian pick it up fully.

**One file, several spans.** Parsing and serializing live in `domain/markdown.ts` (pure). A file
is frontmatter plus `## ` sections, each read and written on its own (`getSpan`/`setSpan`): a save
replaces only the lines between its heading and the next `## ` heading, and appends the section
if it is missing. Everything else in the file passes through untouched.

```
---
kind: project
status: active
area: Coaching
abbrev: AT
---

## Scope
Ship the tender by end of quarter.

## Tasks
- [ ] Draft outreach email #next #alice [created:: 2026-10-28]
- [ ] Pay invoice [created:: 2026-10-28] [due:: 2026-11-05]
- [ ] Signed offer back #wf/alice [due:: 2026-11-06]
- [x] Kickoff call → [[Todos/Kickoff call.note]] [created:: 2026-10-20] [completion:: 2026-11-03]
- [-] Cancelled idea

## Meetings
- 2026-11-03 10:00-11:30 Kickoff Call #prepped → [[Meetings/2026-11-03 - Kickoff Call.note]]
- 2026-11-07 3d Offsite (Off) #monthly
- 2026-11-10 1d Planning day +[[3 Resources/Templates/plan.pdf]]
- 2026-11-12 09:00-11:00 Draft the outline #focusblock
```

| Section | Content | Parsed by |
|---|---|---|
| frontmatter | `status`, `defaultResourceFolder`, `area`, `abbrev`, the optional `show:` line ("Show on this page", `domain/pageShow.ts`: tokens kept as written, the line only while something differs from the default); the retired focus flags `dailyFocus`/`weeklyFocus`/`monthlyFocus` (read and written back only, §3); `kind`, `doneAt`, `archivedAt` and any hand-written key kept as extra lines | `parseFrontMatter` / `writeFrontMatterIntoContent` |
| `## Scope` | free text, the whole span is the value | `parseScopeSpan` / `writeScopeIntoContent` |
| `## Tasks` | one task per line | `parseTasksSpan` / `writeTasksIntoContent` |
| `## Meetings` | one meeting per line | `parseMeetingsSpan` / `writeMeetingsIntoContent` |
| `## Weekly Goals`, `## Monthly Goals` | retired goals of earlier versions | not parsed; no save owns them, so they stay byte for byte (§3) |
| `## Marks` | open "Mark for later" lines (§2.10) | `parseMarksSpan`, `domain/marks.ts` |
| `## Threads` | counterpart status lines `- jordan: active` (§2.6); `area.txt`, or `project.txt` of a Project without an Area, never `Inbox.txt` | `domain/threadsSection.ts` (`parseThreadsSpan` / `writeThreadsIntoContent`) |
| `## Loops` | loop status lines `- workshop/offsite: active, 2026-11-14, [[file]]` (§2.6) | `domain/loopsSection.ts` (`parseLoopsSpan` / `writeLoopsIntoContent`) |
| `## Agreements` | agreement lines `- text #tags [meeting::] [created::] [valid::] [ended::]`; unknown fields, other lines and blank lines kept, an unchanged line written back as read; never in `Inbox.txt` | `domain/agreements.ts` (`parseAgreementsSpan` / `writeAgreementsIntoContent`), written only through `storage/agreements.ts` |
| `## Close-out` | the close-out plan (§2.9) | `domain/closeOut/plan.ts` via `readSectionLines` |

`ensureSkeleton` writes a new file as frontmatter (`kind`, `status: active`) plus empty
`## Scope`, `## Tasks` and `## Meetings`; other sections appear the first time they are written.
The retired focus flags are written back as they were read (only when true); `status` is always written and reads as `active` when
missing or unknown. Frontmatter is written as its extra lines first, then the recognized fields.
Every frontmatter save takes one `FrontMatterFields` object built as
`{...frontMatterOf(item), <change>}` (`storage/dataCache.ts`), so a save can never clear a field
it did not mean to touch. `domain/lifecycleDates.ts` reads and writes `doneAt`/`archivedAt`.

**Tasks.** `- [ ] text`, with `[x]` done and `[-]` cancelled. Cancelling is the only delete: the
line stays in the file and is hidden. The grammar of a task line:

```
- [x] <text with #tags> → [[note]] +[[file]] [meeting:: …] [created:: …] [due:: …] [completion:: …] [source:: …]
```

`Task = {text, done, cancelled, tags, dueDate, flowState, waitingOn, now, notePath, linkedFile,
fields}`. `text` holds the typed text with its tags and never a field. `fields` (`TaskFields =
{due, created, completion, meeting, source, extra}`) are the trailing fields (`domain/taskLine.ts`).
`tags`, `flowState`, `waitingOn` and `now` are derived from `text`; `dueDate` is `fields.due`, or
an older `#due:` tag in `text` when there is no due field. A new todo gets `created` (today);
checking it done writes `completion` (today), unchecking removes it; created and completion dates
are never invented for older todos. `meeting` is the todo's **provenance**, the meeting it was
agreed in: `<date> <display title>` (`domain/provenance.ts`'s `meetingKey`, the shared-page
keyword without `#`, `[` and `]`: Obsidian would read a `#tag` in a field as a tag of the todo), written only where Quick Add shows it first (§2.4) and resolved at read
time (exact key in the todo's scope, then anywhere, then a meeting on the key's date whose thread
tags appear in the key). Provenance never adds tags: where a todo was agreed and where it is to be
acted on are separate facts (§2.6). When no meeting is its origin, `source` names the note the todo
was written in or captured from: its path below the Note root without extension
(`domain/provenance.ts`'s `sourceKey`, same characters left out); `applyProvenance` and
`applySource` each clear the other, so a line has one origin. The card resolves it at read time:
the todo whose own note it is, else the note's name (`resolveSource`). Only
`domain/taskEdit.ts` builds or changes a Task (`newTask`, `withTaskText`, `withTaskDue`,
`withTaskDone`, `withTaskCancelled`, `applyTaskInput`), so the derived fields always match `text`
and `fields`; `deriveTaskFields` is used only inside `domain/`.

**Meetings.** `- [-]? YYYY-MM-DD <slot> title`, every meeting a one-off (no recurrence). The slot
is always written: `HH:mm`, `HH:mm-HH:mm` or `Nd` (a date-only meeting spanning N days, `1d` for
one day); a line without a slot still reads as one day. `Meeting = {title, date, time, endTime,
days, tags, cancelled, notePath, linkedFile}`, `tags` from `deriveMeetingFields(title)`. A
hand-written series line and its indented lines are kept as unknown lines.

**Trailing tokens.** In this order: ` → [[notePath]]` (the item's note, §2.6), then
` +[[linkedFile]]` (an attached existing file), then, on task lines only, the fields. Parsing
strips right to left, writing appends left to right. `notePath` is relative to the item's folder (`Todos/x.note`), absolute when it
starts with `/`, a shared-note anchor `Meetings/Coaching 2026.note#<keyword>`, or a page link
`<note>#page=N`. `linkedFile` is relative to the base root (it can point into Resources) and may
also carry `#page=N`.

**Fields.** A field is a Dataview inline field `[key:: value]` (key `[a-z][\w-]*`), the format the
Obsidian Tasks plugin reads with its "Task Format" set to Dataview. Only fields at the very end of
a line count; a field in the middle of the text is text. Known keys are written in the fixed order
`meeting`, `created`, `due`, `completion` (Tasks reads its fields from the end of the line), as
`[key:: value]`, then unknown fields verbatim in file order, so fields added in Obsidian survive. A
repeated known key or one without a value is kept as an unknown field. Dates are `YYYY-MM-DD`.

**Tags — one mechanism.** Every `#tag` in a task's text or a meeting's title is extracted
(`TAG_RE`, lowercased); `text` itself is never rewritten by parsing. What a tag means:

- **flow state** (`domain/flowState.ts`): `#next`, `#someday`, `#maybe`, and Waiting For as
  `#wf/<slug>` (the counterpart; deeper segments are ignored for the name) or bare `#wf`;
  exclusive by UI convention, first match wins when a file has several. The older
  `#waiting-for` / `#waiting-for:<slug>` are read as Waiting For; `setFlowStateTag` strips every
  form and writes `#wf/<slug>` or `#wf`. `wf` is reserved: never a context tag, never an
  abbreviation.
- **due date** is the `[due:: YYYY-MM-DD]` field, not a tag (`setDueInLine` on a composed line,
  `withTaskDue` on a Task); for a Waiting For task it is the follow-up date. An older
  `#due:YYYY-MM-DD` tag is still read; a Quick Add edit or `withTaskDue` removes it.
- **bare state tags** (`RESERVED_BARE_TAGS`): `#prepped`/`#reviewed` (meeting tracking, §2.6),
  `#monthly` (Month highlight, §2.7), `#focusblock` (focus block, §2.7) and the retired `#now`, which
  `deriveFlowState` reads as `next` when no other flow word is set (`withoutNow` drops it when the
  user moves the todo off Next).
- **context tags**: everything else (`isContextTag`), including nested tags `#coaching/sabina`
  (segments after `/`) and Project/Area abbreviations such as `#AT`. A nested tag is also a
  **thread** (`domain/threads.ts`): type `coaching`, counterpart `sabina`; the plain leaf
  `#sabina` belongs to the counterpart, a plain parent `#coaching` to no thread. Matching is
  read-time only. `#owe/<counterpart>` is a promise made outside a meeting: a context tag, not a
  flow state (it combines with `#next`, due, Someday); `owe` and `wf` name a counterpart, not a
  thread (`isCounterpartType`: no thread lens, no "+ Next"), and `OWE` is refused as an
  abbreviation. A bare `#owe` is a plain context tag.

Helpers that edit text for a tag (`setFlowStateTag`, `setBareTag`,
`insertTagAtPosition`, `removeTagFromText`) strip and re-append; whole-tag guards treat `/`, `-`
and `:` as part of the tag. `stripSpaceAfterHash` removes the space handwriting recognition often
inserts after `#`.

**Abbreviations.** Every Project/Area has a short, user-editable, case-insensitively unique
`abbrev` (`domain/abbrev.ts`): generated on creation (`assignDefaultAbbrevIfMissing`) and filled in
for items without one at the end of every full rebuild (`migrateMissingAbbrevs`). Typed as a tag,
it is a soft reference: it filters Daily (§2.7) and drives quick-file (§2.5); nothing moves on
its own.

**Unknown lines.** A line a span's parser doesn't understand is kept verbatim but written back
*after* the recognized lines of its section on the next save; content survives, its position
relative to recognized lines does not.

### 2.3 The cache

`storage/dataCache.ts` holds one module-level `DataCache {scannedAt, paths, items}` with one
`CachedItem` per Project/Area folder: the raw file text plus every parsed span and frontmatter
field as flat fields (`tasks`, `meetings`, `scope`, `marks`, `threads`, `loops`, `agreements`,
`status`, `focusFlags` (write-only, §3), `area`, `abbrev`, `show`, `defaultResourceFolder`, their extra lines and an
optional `loadError`). It is disposable: a full rebuild always reproduces it from the files.

**Shared Inbox.** `Inbox.txt` is not an item, but the cache keeps it next to them:
`getCachedInbox`, `setCachedInbox(next | updater)`, `subscribeInbox`, `reloadCachedInbox`.
Screens read it through `ui/useCachedInbox.ts`; a write anywhere is seen everywhere.

**How it stays current.**

1. **Full rebuild** (`rebuildCache`): lists the Projects and Areas folders (skipping the Inbox
   folder), stats every data file plus `Inbox.txt` (`statFiles`, one native call), reads them in
   parallel and replaces the cache. One failing file sets that item's `loadError` instead of
   failing the rebuild. Runs on "Reload all files", when a screen finds no cache (Settings → Save
   clears it), and when the incremental refresh cannot work.
2. **Incremental refresh** (`refreshCache`): what `reorient()` runs on every open. Lists the
   folders, stats every data file and `Inbox.txt`, and re-reads only files whose stamp
   (`exists`, `lastModified`, `size`) differs from the recorded one, plus new folders; removed
   folders drop out. A re-read whose text equals the cached text keeps the old object, so
   subscribers hear only about real changes. Falls back to a full rebuild when there is no cache,
   the configured folders differ from `cache.paths`, or the native `statFiles` is missing.
   Requests are de-duplicated. A sync tool that keeps both time and size the same is missed
   until "Reload all files".
3. **Write-through** (`updateItemTasks`, `updateItemMeetings`, `updateItemFrontMatter`,
   `updateItemScope`, `updateItemThreads`, `updateItemRawContent`,
   `removeCachedItem`): every plugin save writes the file first, then updates the cache entry.
   A write-through whose text came from a write that kept an outside edit (below) parses the
   whole text instead of trusting the caller's fields.
4. **Change notification**: write-through changes the item objects in place (giving them new
   arrays, never changing a cached array or entry), so every mutation calls
   `notifyCacheChanged()`, which bumps a version and notifies `subscribeCache` listeners.
   `ui/useCachedItems.ts` turns that into a re-render and a new array identity per change (plain
   `useState` + `useEffect`, paused while a kept tab is hidden). A component that shows only a few facts
   from the cache subscribes selectively: `ui/useAbbrevItems.ts` (abbreviations) and
   `ui/useCacheSignature.ts` (a string computed from the cache; a re-render only when it changes -
   the Current page's tabs and header through `screens/item/usePageFacts.ts`).

`ensureItemCached(kind, name, path)` loads one item on demand when it is not cached yet;
`findCachedItem(path)` reads one. Cross-project views are pure, synchronous transforms over the
warm cache (`storage/dailyAggregate.ts`, `weeklyAggregate.ts`, `monthlyAggregate.ts`,
`reviewAggregate.ts`, `threadAggregate.ts`, `tendingRoster.ts`,
`sinceLast.ts`, `projectGlance.ts`), never their own filesystem scans.

**Writing a data file.** Every save of `project.txt`, `area.txt` or `Inbox.txt` goes through
`storage/dataFileWrite.ts`'s `writeDataFile(kind, itemPath, filePath, base, {parts, apply})`:
the parts it owns (frontmatter, `## ` sections) and a pure `apply` that writes them into any
version of the file. It re-reads the file and lets `domain/writeGuard.ts` decide against `base`,
the text the change was made on: unchanged, write as always; an outside edit to other parts,
write into the file as it is now and keep both; an outside edit to the same part, load the
outside version into the cache and ask in the status slot which version wins
(`storage/writeConflicts.ts`, `ui/useWriteConflicts.ts`) - "Use mine" writes and the save
completes, "Use the file" fails it with `FileConflictError`; a file that is gone is never
recreated. Saves of one file run one after another. Natively, `writeTextFile` writes a hidden
`.<name>.gtdpara-tmp` next to the file and renames it over the file (atomic), falling back to a
direct write with a warning when the rename fails; the Integrity Check lists leftovers. Detail:
`docs/dev/history/technical-design-quality-hardening.md` §3.

What Kept does not cache: the Files pane lists folders live on every visit, and Google
Calendar and Gmail have their own caches (§2.11). Detail:
`docs/dev/history/technical-design-cache-subscription-and-shared-add-path.md`,
`docs/dev/history/technical-design-files-0.6.md`.

### 2.4 Quick Add and editing

**One widget.** `ui/QuickAddWidget.tsx` is every screen's single add-and-edit surface: a box of
fixed height holding a form (`ui/quickAdd/form/`, `docs/dev/history/technical-design-quickadd-redesign.md`):
one two-line field (a title stays one line of its file), row 3 per kind (todo 📅 and w/f; meeting
date, time, warning sign, F; agreement valid till; note its folder) and row 4 (the clip, the grey
origin line, ✕, the main button: "+ Add" adds to the screen's `fixedDestination`, Cancel · Save in
edit mode). The kind comes from the kind buttons (`KindButtons.tsx`) the box folds to with ✕. The
strips (`form/StripHost.tsx`, `WhenStrip.tsx`, `ui/writing/WritingStrip.tsx`): the text strip
above the box with ⚡ Suggest and Clipboard views, the date / time / valid-till strips over the
field's second line with ± Adjust (`domain/writing/whenSteps.ts`) and ⚡ Suggest views; at most one
shows, none while the status slot holds a confirm, modal or error (`useStatusBlocking`); each ends
in ✕ (`useStripHide`). The edit form holds fields only; commands that act at once live on the item
card (§2.4 Rows) - only a loop's own edit (the loop overview, no card) keeps Refile in row 4. The
widget is long-lived per screen (no `key` remounts): the drafts survive kind switches and edits
elsewhere. A screen names the item being edited with one `editTarget` prop (`editTargetFor(key,
{task, meeting, loop})`). The widget is a composition in `ui/quickAdd/`: the box
(`QuickAddFrame.tsx`, its `form` layout), one hook per draft (`useTaskDraft`, `useMeetingDraft`,
`useNoteDraft`, `useAgreementDraft`) over the shared state of `useQuickAddCore`, the edit session
(`useEditSession`) and the form slots (`form/useFormSlots.tsx`). A kind's slots are built once it
is shown, and every kind's right after the next e-ink flush (`utils/einkFlush.ts`); built slots
stay, hidden. The lasso-capture panel is its own shell over the same drafts
(`ui/quickAdd/CaptureQuickAdd.tsx`, §2.10). The note form creates a standalone `.note` in the Files
pane's current folder (`storage/standaloneNotes.ts`), its `#tags` becoming page keywords. After
+ Add, Daily and the Current page select the new item, so its card shows (`onAdded` in
`ui/useEntryActions.ts`, the Current page's add handlers); its `+ Todo` / `+ Meeting` opens the next
draft for the same place (on Daily with the place's abbreviation tag, `prefillAbbrev`).

**Tags in the widget.** The text strip's ⚡ Suggest view (`domain/writing/suggestOptions.ts`)
offers recently used tags (`storage/tagUsage.ts`, per profile) and the abbreviations of places used
lately; a tap writes the tag at the cursor. Typing a recognized abbreviation tag turns "+ Add" into "+ Add to `<Name>`" and
Save into "Save to `<Name>`", which saves and moves in one step (§2.5); after "+ Add to", the next
draft starts with that tag again. When a just-added meeting is not visible on the current
screen, the status message says where it went (`domain/dateLabel.ts`'s `describeAddedDate`, via
the `isMeetingDateVisible` prop).

**Requests from the screen** (`ui/quickAdd/`). `prefill` appends text to a draft (Gmail);
`meetingSeed` replaces the meeting draft ("+ Next <type>", `domain/nextMeeting.ts`'s
`nextMeetingSeed`; it waits until an open edit has closed); both act once per nonce
(`useDraftRequests.ts`). `provenance` (`QuickAddAdds`, at most two parts) shows one grey line
in row 4 in create mode for a todo (`ProvenanceLine.tsx`, each part with its own ✕
that drops it for one todo). The widget only shows it; the screen writes it: `useProvenance.ts`
applies `domain/provenance.ts`'s `applyProvenance` to the composed line (`[meeting:: <key>]` set,
the text left as typed) before `buildTask` - Review's "Meetings to close out", the thread
overview and capture from a meeting's note page use it - and `usePresetTag.ts` adds a tag
(`domain/loopEdit.ts`'s `withOwnerTag`, never twice), the thread overview's thread tag. When
Kept was opened from a note and the screen names no meeting, the widget itself adds the note as
the todo's `source` (`useSource`, a part with its own ✕).

**One edit and one arm per screen.** `ui/useEditTarget.ts` holds a screen's edit target (the
row open in the widget) and, where the screen has a Files pane, its arm (a row waiting for a
Files-pane pick: link a file, refile), and its mode: `card` after `select(t)` (a first tap),
`edit` after the card's Edit or a second `select` of the same target; `start(t)` is select + edit.
Every switch first runs **save-then-switch**
(`ui/useEditFlush.ts`): the widget saves the open row's changes if anything changed, and only a
successful save switches; a failed save keeps the edit open with its error. `cancel()` ends the
edit and any arm started from it; `armFor`/`cancelArm` leave the edit open. Leaving the tab saves
too; drafts of new items are never saved implicitly. Inbox, Current, Daily, Week/Month
(`screens/usePlanningScreen.ts`), Review's Inbox step and the thread/loop overviews
(`ui/useEntryActions.ts`) use this hook.
`ui/useActionError.ts` gives a screen one error slot for its actions (`run`, and `runSave`, which
resolves `false` on failure for save-then-switch).

**One write path.** `storage/itemMutations.ts` is the only code that builds and places tasks and
meetings: `buildTask`/`buildMeeting`, `applyTaskEdit`/`applyMeetingEdit`, `addTaskToDestination`/
`addMeetingToDestination`, and `mutateEntryTasks`/`mutateEntryMeetings` (re-read the entry's
source, check the index still matches, apply, save, write through). A function that may write
the Inbox takes an `InboxContext {inbox, inboxPath}` and returns `{nextInbox}` for the caller to
put into the shared Inbox. An index that no longer matches throws a "changed on disk" message.
Quick Add hands over a todo as one composed line (`domain/quickAddCompose.ts`'s `composeTaskText`:
text, flow tag, `[due:: …]`); `buildTask` splits it and adds `created`, and `applyTaskEdit` takes
the text and the due date from it (a line without `[due:: …]` clears the due date) and keeps
`created`, `meeting`, `completion` and unknown fields. Done toggles, cancels and due changes on
the screens go through `domain/taskEdit.ts`.

**Rows.** `ui/TaskRow.tsx` and `ui/MeetingRow.tsx` are the only row components. A task row shows
labels after its title (`domain/taskLabels.ts`, `ui/TaskLabels.tsx`, layout in
`ui/taskRowLayout.ts`: `#next`, `#w/f Name`, `#due 5.10.`, overdue `!`), wrapped and
clamped together with the title; only the `#w/f Name` label reacts to touch. Tags in
a row's title go through `ui/TaggableText.tsx`: a nested context tag always opens the thread
overview with the row's item as owner (rows get `ownerPath`; Inbox lists pass the Inbox folder),
plain tags stay text; the `#w/f Name` label and an `#owe/<name>` tag open the counterpart lens for `<name>`
(`openOverview` forces it for `wf`/`owe`; the header then shows "All <name>" without a
switch). Meeting
rows have two fixed heights (one line 37 dp, two lines 57 dp); every list has a 1-line/2-line
switch remembered per list for the session (`ui/listLayout.ts`). Every action (note, file, prep/
review, highlight, source) is an optional prop, so a list enables features by props, never by
its own row. A meeting row is quiet: its own targets are the title's tags, the note icon and the
clip of a linked file; the prep/review icon and the read-only M (2-line rows) sit inside its main
tap target, which selects the meeting. A row's tap targets carry its vertical padding, so they
span the row's full height (the row itself has none). Everything else acts on the selected item
through its **item card** in Quick Add's place (the box starts closed: **+ Todo**, **+ Meeting**…
open a kind, `ui/quickAdd/KindButtons.tsx`): `ui/useEditTarget.ts` holds the selection in mode `card`
(first tap), `edit` (the card's Edit or a second tap; Save returns to `card`) or `add` (Quick Add
for the selected meeting, from its context panel, §2.7); every screen
with Quick Add builds the card with `ui/itemCard/useMeetingCard.ts` from its selection and its
own write path (`updateMeeting` changes the current stored copy) and passes it as
`QuickAddWidget`'s `meetingCard`. `ui/itemCard/MeetingCard.tsx` lays it out in the box's four
rows; what shows (phase, Meeting or Focus, thread or loop link, P/R, M, F, note, Reflect, file or +clip where a Files pane
exists, area chip with refile arrow, New from this, Cancel meeting) is `domain/itemCard.ts`'s
`meetingCardModel`. Todos work the same way: `ui/itemCard/useTodoCard.ts` (`updateTask` changes
the current stored copy; done goes through the screen's own row handler so the Engage
prompt reacts as on the row), `TodoCard.tsx`, `todoCardModel` (state heading, the
meeting it was agreed in with its thread link, done, flow chips, note, area
chip with refile arrow, file or +clip, delete) - passed as `QuickAddWidget`'s `todoCard`. Shared
parts (`SquareButton`, `CardRow1`, `AreaChip`, `FileSlot`) are `ui/itemCard/parts.tsx`. Detail:
`docs/dev/history/technical-design-unified-quickadd.md`,
`docs/dev/history/technical-design-meeting-lists.md`,
`docs/dev/history/technical-design-meeting-reflection.md`,
`docs/dev/history/technical-design-item-card.md`.

**Writing help.** Every Quick Add text field (todo, meeting title, note title, agreement words),
the date fields and the meeting time field run their changes through `ui/writing/useWritingHelp.ts`.
Only a burst (a change inserting more than one character: recognition or Paste,
`domain/writing/insertion.ts`) is checked, or a typed space or punctuation that ends a tag. Tags
are compared with a known-tag index (`domain/writing/knownTags.ts`, built by
`storage/knownTagIndex.ts` from the cache, the Note setups, abbreviations, counterparts, contexts,
recent tags and Kept's own words, and kept per cache version and settings object): a handwriting
skeleton (`tagSkeleton.ts`, Rule A), one step off (Rule B), plural endings (Rule P), nested tags
per part (`tagCheck.ts`). The strip (`ui/writing/WritingStrip.tsx`, and `DateNudgeStrip`'s lead slot
for dates) shows the one thing `domain/writing/stripContent.ts` picks: up to two fixes (→ #x, Keep,
Edit ›), "read as … · Undo", a choice, completions (`completion.ts`, whenever the cursor sits right after an unfinished tag), the
feedback line - where the
page goes, from `storage/noteTargets.ts` `notePlaceOf`, the note icon's own placement - or the
resting buttons. A tag changes only on a tap, except the two spacing fixes of
`normalizeTagSpacing`; learned corrections (`storage/learnedTagFixes.ts`, per profile, plugin-internal)
and dates and times with exactly one reading (`readDateTime.ts`, wrapping `parseMeetingWhen`)
are applied visibly with Undo. No timer: a moment ends on the next touch, focus or burst. + Add
with an unanswered fix shows it and asks once in the status slot (`confirmAdd`). Meetings get past
and overlap warnings and the usual slot of their thread or loop - the date strip offers its date,
the time strip its time, each filling only its own field (`meetingHints.ts`,
`ui/writing/draftMeetingHints.ts`). Settings → Input (`screens/settings/InputTab.tsx`) lists the
learned corrections and the tags used once that look like a typo (`domain/writing/tagTypos.ts`,
`storage/tagTypoLines.ts`), whose → rewrites that one line through `mutateEntryTasks` /
`mutateEntryMeetings`; the Integrity Check's whole-run `tagTypo` reports them. Detail:
`docs/dev/history/technical-design-writing-help.md`.

### 2.5 Moving and filing

**One move.** Every move of a todo or meeting to another Project, Area or the Inbox — Inbox
filing, Refile, abbreviation quick-file, close-out's "→ Area"/"→ Inbox" — calls
`storage/entryMove.ts`'s `moveTask`/`moveMeeting(source, index, updated, target, ui)`. It appends
to the target first, then removes from the source (a failure in between leaves a duplicate, never
a loss), updating files, cache and shared Inbox, so screens only re-render. The write runs inside
`moveEntryWithNote`, which takes care of the note:

1. `classifyNotePath` (§2.6) and `domain/noteRelocation.ts` plan it: `none` (no note, or an
   absolute link), `missing`, `own` or `shared`.
2. When a note file is affected, the status slot asks for confirmation (`ui/useEntryMoveUi.ts`,
   texts from `domain/fileChangeText.ts`); ✕ writes nothing.
3. An own note moves first, to the same relative place in the target with a collision-free name;
   a failed note move stops before any data file is written.
4. A shared page stays in its file; the entry's anchor becomes absolute.

Linked files are not moved. Closing one entry from outside its own screen (close-out's
Done/Cancel) goes through `storage/itemMove.ts`.

**Where moving starts.**

- **Refile** — the arrow on the item card's area chip, on screens with a Files pane: Inbox,
  Current and Review's Inbox step. It arms the pane's **Browse** root; picking a Project or Area moves the row.
  `storage/inboxFiling.ts`'s `resolveFilingPick` turns the pick into a target. Refile never
  offers the Inbox, only Active items; picking the item's own location does nothing.
- **Quick-file** — typing a recognized abbreviation tag (`domain/abbrev.ts`'s
  `resolveAbbrevFileTarget`, Active or On Hold items, the first matching tag in the text, never the
  item's own location) shows "Save to `<Name>`" in edit mode (save, then move) (Daily, Week, Month, Inbox, Current,
  Review's Inbox step) and "+ Add to `<Name>`" in create mode. The tag is removed from the saved
  text. Daily, Week and Month pass `editingItemPath`, because their `fixedDestination` is always
  the Inbox while the edited row can live anywhere.
- **Capture** files to a chosen Project/Area or the Inbox directly (§2.10).

**The Files pane.** `ui/FileBrowserPane.tsx` is one folder browser with several roots as
mini-tabs, each listed live and sorted alphabetically. A `LinkTarget` puts it into `locating`
(jump to and highlight a linked file's row) or `arming` (a tap picks: a file for a link, or with
`pickKind: 'folder'` a Project/Area); the pick message is a modal in the status slot with Cancel.
Roots never appear or disappear while arming; roots that cannot take the pick render `disabled`.
The **Browse** root (`sources`) shows "Projects" and "Areas", then the Active items of that kind:
a tap there jumps to the item (`onNavigateToItem`), picks it while refile-arming, or drills in
while link-arming. `startAt` lets an arm open directly in one source (Assign to Area). A root can
carry Browse as its `alternate` instead of a tab of its own: the slot shows it (labelled
"Browse") while an arm targets it and switches back when the arm ends; during a file-link arm the
slot's list starts with "Other Projects/Areas ›", which opens it there. `extraTabs` add tabs with
their own content before the roots (the Current page's Threads tab); the first is shown when the
pane opens and when `resetKey` changes. A root's folder is listed only once a root has been shown
in that mount (its tab, an arm, a locate), so a pane opening on an extra tab lists nothing. Arming and locating never switch to one and disable them;
an arm started on one switches to its root and back to the extra tab when it ends. An extra tab
can carry an `armingRoot`: while any arm is active that root takes the tab's slot (with its
`alternate`), and the slot is the extra tab again when the arm ends. Roots per screen:

- Inbox and Review's Inbox step: Resources, Browse.
- Current, Project: the Threads and Loops tabs, then the **Files** group (`groupLabel`): Project
  Files (Browse as its alternate), Area Files (once assigned), Resources.
- Current, Area: the Threads and Projects tabs, then the **Files** group: Area Files, Resources.
  Project Files (its assigned Projects; Browse as its alternate) is the Projects tab's
  `armingRoot`.

With `groupLabel` the roots share one top tab and a second MiniTabs row picks the root (its
`shortLabel`); the tab arithmetic is `ui/fileBrowserGroup.ts`. Without it (Inbox, Review) every
root is a top tab.

The Resources root can pin a per-item default subfolder (`defaultResourceFolder`).

### 2.6 Notes, linked files and Note setups

**Linked notes.** Each todo or meeting can have one note. The note icon on every row calls
`storage/meetingNoteContent.ts`'s `openOrCreateMeetingNote`/`openOrCreateTodoNote`. When the item
has a link, it always reopens in the linked file. Otherwise the plan (`storage/itemNotePlan.ts`'s
`planItemNote`, read-only,
`domain/noteCreationPlan.ts`) is one of `new-own-file`, `new-page`, `new-shared-file`,
`link-page`, `recreate-page`, `recreate-shared-file`, `recreate-own-file`; every screen passes
`confirmCreate` (`ui/useNoteCreateConfirm.ts`), which shows the plan in the status slot, and ✕
writes and opens nothing. Own notes live in the item's `Todos/` or `Meetings/` subfolder
(`storage/noteLinks.ts`'s `createLinkedNote`; meeting notes are named
`<date> - <title>.note`, collisions get ` (2)`, file names pass `domain/fileName.ts`'s rule).
Inbox items always get own notes. Absolute links (a lasso source note) are never recreated.

`classifyNotePath` reads a stored `notePath` against the file system: a page link, a shared
anchor whose file exists, a literal own-note path (older own notes may contain `#` in their
name), or, when nothing exists, an anchor with a `.note` file part (shared, missing) versus an
own note (missing).

**Linked files.** `linkedFile` attaches one existing file to a todo or meeting
(`storage/linkedFiles.ts`): a paperclip on the row opens it (`openLinkedFile`, at its page when it
carries `#page=N`); edit mode shows it with ⚠ when missing and ✕ to remove it; a new link is set
by arming the Files pane from the row and tapping a file. `locateLinkedFile` finds the root and
folder for auto-locate. Gmail email notes and attachments become linked files under Resources
(§2.11). The Files pane's **Device** tab (`ui/fileBrowser/useDeviceRoot.ts`, roots from
`storage/deviceRoots.ts`) offers the Supernote's own folders next to `Note` and an SD card; a file
outside the base folder is stored with its absolute path (`toLinkedFile`), and every arm's pick goes
through `pickedPath`. While a file is linked, the **This-file** rows (`ui/fileBrowser/ThisFileRows.tsx`)
offer the note or document Kept was opened from (`ui/useThisFile.ts`, pure targets in
`domain/linkTargets.ts`), with or without its page; Quick Add's text strip offers the same file as
`📎 This file` (`ui/quickAdd/useThisFileChoice.ts`, prop `thisFileLine`; off until tapped, a
document with its page, a note without), handed to the screen's add handler as its third argument,
`linkedFile`. Daily, without a Files pane, links from a card through `screens/daily/LinkPicker.tsx`
in the list's place. Detail: `docs/dev/history/technical-design-linked-files.md`,
`docs/dev/history/technical-design-easy-start.md` §6.

**Note setups.** `domain/noteSetups.ts` defines `NoteSetup`s (stored in `settings.noteSetups`,
edited in Settings → Note setups, `screens/settings/noteSetups/`): one per thing tracked - a
name, one or more tags (each tag in one setup only, `validateSetupTags`), a kind (**Thread** or
**Loop**), where notes go (`notebook`: own note per item when null; a Loop setup's is the loop
note), meeting tracking, and `pages`: an own `PageLayout` per `PageKind` (`meeting`, `todo`,
`first` for loops, `home` for the Default only) where the page doesn't use the Default's. The Default
(`settings.noteSetupDefaults`) has a page per kind, tracking and an optional notebook for items
no setup matches. A page's content is a `PageLayout` (`domain/pageLayout.ts`): a MyStyle
background and positioned pieces (`title`, `dateTitle`, `date`, `time`, `text` from the layout's
own texts, `related` open todos, `link` to the item's linked file, `sinceLast`; `PIECE_PAGES`
says which page offers which). Title and Date & title write tags as words
(`domain/markdown.ts`'s `tagsAsWords`). A setup tag matches itself and every nested tag under it
(`tagMatchesSetupTag`). `noteCandidates` lists where a first note can go, best first: Thread
setups first for a meeting, Loop setups first for a todo (an active loop's note; outside one the
item's own note), list order within a kind, the Default without a match; `storage/noteTargets.ts`
places them in the file system and `planItemNote` turns the others into `alternatives`, offered
as a second button in the confirm (`ui/useStatusChoice.ts`). An existing link decides; its
layout is the one of the candidate whose file it is (`layoutForLink`). A fresh install gets the
Default with the standard Meeting, First, Reflection and Home pages and the home notebook
(`DEFAULT_SETTINGS.noteSetupDefaults` = `seedNoteSetupDefaults()`).

- **Content.** `storage/meetingNoteContent.ts`'s `populatePage` writes one textbox element per piece; pieces are always
  regenerated, never merged. Each textbox is sized by on-device text measurement
  (`storage/notePieceMetrics.ts` → native `TextboxMetrics`) and capped at the piece's
  `maxWidthPx`. Re-population on reopen stops once the meeting is over or the todo is done or
  cancelled (`isMeetingAutoUpdateFrozen`, `isTodoAutoUpdateFrozen`); creation always populates.
  The delete before the insert is planned by `domain/noteFindability.ts`'s `staleManagedNums`:
  every element with a Kept marker plus titles that cover only those.
- **Headings.** A piece's `heading` switch (`pieceIsHeading`: absent = on for `dateTitle`, off
  otherwise, never for `link`) makes `storage/noteFindability.ts`'s `applyPieceHeadings` add a
  title element (type 100, `supernote/noteTitles.ts`) over the piece's textbox after the insert:
  `title.controlTrailNums = [numInPage]`, `title.style = settings.noteHeadingStyle` (default 3),
  marker `NOTE_HEADING_USERDATA`, all titles in one `insertElements`. A failure is logged and
  never fails the note. Supernote builds the table of contents from these titles.
- **Keywords.** Every non-frozen refresh (and creation) calls `syncPageKeywords` before the layout
  is resolved: the page gets the item's date keyword (`itemDateKeyword`: meeting date, todo
  `created`) and its context tags; other bare `YYYY-MM-DD` keywords are deleted
  (`planPageKeywords`), tag keywords never. The page order reads the bare date as the start of an item.
- **Notebooks.** A setup with a notebook puts every meeting and todo it covers into one `.note`
  per Project/Area (in the notebook's folder, created on first use): each item gets a page located by keyword (meeting: `<date> <title>`;
  todo: its text without functional tags; both fitted to the 43-character keyword limit by
  `fitKeyword`), inserted on the timeline (`storage/sharedNotePages.ts`
  is the page engine, decisions in `domain/sharedNotePages.ts`). `domain/pageOrder.ts` alone
  decides a new page's position: `pageMarks` reads each page as the start of an item (bare date
  keyword, or a pre-0.13 anchor with a leading date) or a continuation page, and pinned (a loop
  note's `loop <kind>/<name>` page 1); `timelineInsertIndex` puts the page before the first later
  start, never between an item's pages or before a pinned page. The date is the meeting's date
  or the todo's `created` (today without one); pages are never moved later. The shared file name is a
  template (`renderSharedFileName`: `{tag}`, `{subtag}`, `{name}`, `{abbr}`, `{year}`,
  `{quarter}`, `{month}`, `{day}`), so one setup can split into one file per type, client and
  year; `setupTypeTag` gives the setup tag the item matched, `setupSubtag` the nested part after
  it. `{name}`/`{abbr}` are the owning Project's or Area's folder name and abbreviation,
  resolved in storage (`storage/noteOwner.ts`) and passed in, for loop notes too.
- **Page → entry.** Which todo or meeting a note page belongs to - its own note, a page link
  (`<note>#page=N`) or its page in a shared notebook (keyword: `todoPageKeyword` /
  `meetingPageKeyword`; a meeting's Reflection page by its reflection keyword) - is answered once: `domain/notePageEntry.ts` (`notePageCandidates`, pure)
  and `storage/notePageEntry.ts` (`entryForNotePage`, one `getKeyWords` call for that page).
- **Page → section.** A page nothing claims belongs to the nearest earlier **section page**: an
  entry's page link or keyword (a cancelled entry's too), the `home` page, a `loop …` page, or a
  Supernote title (`domain/pageSection.ts`: `claimOfPage`, `sectionOfPage`, `sectionTitleOf`,
  pure). `storage/pageSection.ts`'s `pageSectionOf` runs it over the notebook's **page index**
  (`storage/notebookPages.ts`: every page's keywords and titles in two calls, cached per file and
  modification time; a heading's typed text read lazily with one `getElements` and memoized) and
  falls back to `entryForNotePage` when the index can't be read. The caller hands the index reader
  in (`NOTEBOOK_PAGES`), so modules that only resolve owners load without the SDK. Engage's owner
  (`storage/noteOwnerOf.ts`: a home notebook belongs to its item even when it is a loop's note,
  `isHomeNotebookFile`), its section line, and Capture's provenance and For chips
  (`storage/threadProvenance.ts`, `ui/capture/useSourceSection.ts`) all read it. Detail:
  `docs/dev/history/technical-design-engage-page-owner.md`.
- **Loops.** A Loop setup's tags are loop kinds (`domain/loops.ts`'s `loopKindsOf`, readable at
  once through `storage/loopKinds.ts`); `#<kind>/<name>` is a loop, its line lives in the owner's
  `## Loops` section (`domain/loopsSection.ts`, on the generic `domain/statusSection.ts` that
  `## Threads` uses too). A todo that is only a loop tag becomes its line after every task write
  of an Area or Project (`storage/loops.ts`, the cache's tasks-written hook), so Quick Add, the
  chips, the Review and filing from the Inbox all start loops the same way. The loop note
  (`storage/loopNotes.ts`) is named from the setup's note name with the main date, lives in the
  owner folder, starts with the loop's own page (the setup's First page), and gets a page for each
  meeting or todo of an active loop it is chosen for (`noteCandidates`). Closing
  (`setLoopStatus`) refuses while `closeBlockers` finds an open todo or a meeting ahead. Review's
  "Open loops" (`storage/loopRoster.ts`) lists them per scope. Loop kinds are never counterparts.
- **Meeting tracking.** A setup (or the Default) can switch on *Prepare before* and/or *Review
  after*; a meeting is tracked when any setup it matches asks for it, or, matching none, when the
  Default does (`resolveMeetingTracking`).
  State is `#prepped`/`#reviewed` on the meeting line; every meeting row shows one small P/R
  icon (check when done), read-only; the meeting card's P/R toggles it through
  `domain/meetingTracking.ts`'s `toggleMeetingTracking`. Quick Add's edit form leaves the
  state tags out of the title (`stripTrackingTags`) and `applyMeetingEdit` puts back the stored
  copy's state (`withTrackingTagsOf`), so Save never undoes a tick. The phase switches at the real end of the meeting (`meetingEndMs`).
  Review's "Meetings to close out" lists outstanding reviews of the last
  `REVIEW_LOOKBACK_DAYS` (7) days.
- **Reflection page.** A meeting that is over (and not cancelled) can get one page kind
  `review` ("Reflection page", own or Default layout; the Default's is Date & title). It goes
  after the meeting's page and its continuation pages (`domain/pageOrder.ts`'s
  `afterItemIndex`, inserted by `storage/sharedNotePages.ts`'s `insertPageAt`), carries the
  keyword `reflection <date> <title>` (`domain/reflection.ts`, fitted, never date-leading) and the
  meeting's tags but no date keyword, so it stays a continuation page. Whether it exists is read
  from the note: `reflectionPageOf` scans the meeting's continuation pages for the prefix, so a
  renamed meeting finds it again (its keyword is renamed lazily on open).
  `storage/reflectionPage.ts` finds, creates (one confirm, plan kind `new-reflection`; a meeting
  without a page gets it first through `ensureMeetingNote`, the planning half of
  `openOrCreateMeetingNote`) and opens it; `ui/useReflectionLookup.ts` gives the label. Entry
  points: the meeting card, Review's close-out pill, the thread/loop overview's Looking back,
  and Engage's moment strip on the meeting's page (`screens/engage/MomentStrip.tsx`, After).
  Writing it never ticks `#reviewed`.
- **Since last time.** A Meeting page can place the `sinceLast` piece (never in a page's
  defaults): `storage/sinceLast.ts`'s `buildSinceLast` takes the meeting's first thread tag, the
  thread lens with the meeting's item as owner, and the previous meeting of the thread, and lists
  Agreed last time (open, then done, Someday/Maybe included), I owe, Waiting for, Relevant
  (the overview's lists, without Someday/Maybe) and Done since then, each todo once;
  `domain/sinceLastText.ts` prints at most 6 lines per block, then "… +N more". It follows the
  freeze rule above like every piece.

**Home notebooks.** A Project's or Area's home notebook is the Default's notebook rendered for it
(`domain/homeNotebook.ts`'s `homeNotebookName`, the one rendering `storage/noteTargets.ts`'s
placement uses too); without a Default notebook the feature is hidden, the Inbox never has one.
`storage/homeNotebooks.ts`'s `homeNotebookOf(item, settings)` is the building block: folder,
file, and whether it exists from an in-memory state cache filled by one `statFiles` per item set
(`ui/useHomeNotebooks.ts`; refreshed on cache, folder and files-checked events). The notebook
icon (`ui/HomeNotebookButton.tsx`) sits on the Projects/Areas rows and the page header (and a
focus block's card opens it when no Note setup places the block, §2.7); a tap (`ui/useHomeNotebookTap.ts`, decided by
`planHomeNotebookTap`) opens on the last viewed page (`openPath(path, -1)`), creates after the
note confirm, or offers Create <year> · Open <last year>. A new home notebook gets the `home`
keyword on page 1 and the Default's **Home page** (PageKind `home`: Title, `scope`; the retired
`goals` piece stays a valid type that renders nothing), written once, from the icon (`storage/homeNotebookCreate.ts`)
or from a todo's or meeting's first note into that file (`itemNotePlan` → `fillHomePage`); the
page order pins it first. The Notebook tab lists the years and the experimental **Contents**
(`domain/notebookContents.ts` / `storage/notebookContents.ts`: Kept's pages titled from their
item, other headings from the textbox they cover - by trail, title element or position - on the
shared page index `storage/notebookPages.ts`; switch `notebookContentsEnabled`, which hides the
Contents only). Engage shows "Go to <notebook>
›" in another note of the owner (`screens/engage/useEngageGoTo.ts`). The item's name is kept as
`name:` in its front matter (`readStoredName`); a folder renamed elsewhere is offered as a rename
on the page (`ui/useHomeNotebookRenameOffer.ts`) and reported by the Integrity Check; the rename
(`storage/homeNotebookRename.ts`) moves this year's file and re-points links and marks through
the file-name fix's write-through. Detail: `docs/dev/history/technical-design-home-notebooks.md`.

**Counterparts and tending.** A counterpart (the second segment of a nested tag) belongs to a
**scope**: an Area with its assigned Projects, or a Project without an Area
(`domain/counterparts.ts`: `counterpartScopes`, `scopeOwnerOf`, `scopeMembers`; a Project whose
`area:` names no known Area counts as one without). Only nested tags whose type is a Thread setup tag
(`threadTypesOf`: the first segment of every enabled Thread setup's tags) or `wf`/`owe` make counterparts.
`counterpartsOf` lists them per scope with `status` `new` (in use, no line) / `active` /
`inactive`, their meeting threads, the one-off marker (`wf`/`owe` only, labelled "w/f only",
"owe only", "w/f · owe only") and `backInUse` (inactive with an upcoming meeting of one of its
threads). The status lines live in the scope owner's `## Threads` section (§2.2); a section found
in a member Project is read too, the owner's line wins. The only writer is
`storage/counterparts.ts`'s `setCounterpartStatus`, which resolves the owner and writes its file
and cache. The Inbox has no counterparts. `storage/tendingRoster.ts` builds per scope the
counterparts to confirm, the active and the inactive ones, each with signals from the overview's
counterpart lens (last and next meeting, I owe, Waiting for and the oldest one's age); the
Threads tab (§2.1) and Review's "Tending threads" (§2.8) show it. Setting one inactive runs
`ui/CounterpartCloseOut.tsx` over its open I owe, Waiting for and Relevant todos (Done / Cancel /
Keep through `storage/itemMove.ts`'s `closeTask`) and its active agreements (Keep / End / End all
through `storage/agreements.ts`), or one status-slot confirmation when nothing is open. "Not" on a counterpart back in use only hides that offer for the session
(`screens/thread/useTending.ts`). Inactive counterparts are left out of the tag suggestions
(`storage/tagUsage.ts`); the debug bundle counts status lines. Detail:
`docs/dev/history/technical-design-tending-threads.md`.

Detail: `docs/dev/history/technical-design-note-setups.md`,
`docs/dev/history/technical-design-note-templates.md`,
`docs/dev/history/technical-design-shared-note-pages.md`,
`docs/dev/history/technical-design-split-by-tag.md`,
`docs/dev/history/technical-design-meeting-tracking.md`,
`docs/dev/history/technical-design-textbox-metrics.md`,
`docs/dev/history/technical-design-projects-findable-notes.md`.

### 2.7 Daily, Week and Month

**Contexts** (`domain/contexts.ts`, settings `contexts` and `activeContextId`, '' = Everything,
both per profile). A context has Show (`shows`) and Except (`hides`). Show has two parts, Where
(Areas and Projects; an Area also matches its Projects) and What (tags; a tag also matches the tags
nested under it, so a loop kind or thread type is a plain tag entry); an empty part sets no limit,
an entry passes either part, or both with `onlyInPlaces`, and Except always wins (`shown`).
`contextMatcher(ctx, items, today)` answers `itemShown` from rows worked out once: an item shows
when it passes itself or holds an open todo or a meeting from today on that passes, an Area also
through its Projects. `taskShown` (the Inbox always passes) and `meetingState` (`shown` or
`dimmed`, never hidden) need no items. `contextSentence` says what a context shows ("Show #computer
in Work except #wifi"), in the editor and the list. Screens read it through
`ui/context/useContextMatcher.ts` (`ContextFilter`: matcher over the cached items, kinds, the tab's
**Show** / `narrow()`, back to `startAll` when the tab is left, the hidden line's text);
`ui/context/HiddenLine.tsx` ends every filtered list ("Hidden by Home: 4 todos · Show"). The chip
is in `ui/TabBar.tsx`; a tap opens Settings → Contexts, where each row's radio makes a context
active (`useContextsDraft.handleActivate`); Quick Add warns when a new entry lands outside the
context (`ui/context/useHiddenAddNotice.ts`). Settings → Contexts edits them
(`screens/settings/contexts/`: a header with the name, Save - active only while `contextChanged` -
and Delete, the sentence and the next count; tabs General · Show · Except; Areas, Projects and Tags
as chips paged by where they really land, `ui/PagedChipGrid.tsx`; New tag, the loop/thread types
without `wf`/`owe`, the "Only inside the selected areas and projects" switch). Review starts in
Everything (`startAll`) and narrows only on request (§2.8). Detail:
`docs/dev/history/technical-design-contexts-tags.md`, `technical-design-time-and-place.md` §3.3.

**Focus blocks** (`domain/focusBlock.ts`): a meeting tagged `#focusblock` (the F toggle in Quick
Add and on the card). No prep/review tracking, no Reflection page, never in "Meetings to close
out"; its note follows a matching Note setup, else the card opens the owner's home notebook
(`focusBlockNoteTarget`). Rows show a filled F, chips "F …", the Month row F/F<n> for the focus blocks marked M (shown by name like any highlight); lists of
meetings and focus blocks are titled **Schedule** (`domain/meetingDisplay.ts`'s `SCHEDULE_LABEL`,
`scheduleCountText`).

**The context panel** (`domain/meetingContext.ts`, `ui/meetingContext/`): a selected meeting or
block on Daily, Week or Month shows, below its card, its owner's I owe / Next / Waiting for /
Agreed last time (a thread), what came out of its meetings (a loop), or what is linked to a plain
meeting with its owner's next todos as a fallback. "+ Quick Add to meeting" switches the card's
slot to Quick Add (`useEditTarget` mode `add`) with the parts Engage would use
(`domain/meetingQuickAdd.ts`, shared with `useEngageQuickAdd`). `useMeetingContextSlot` holds the
per-screen wiring.

**Daily** (`screens/DailyView.tsx`, aggregate `storage/dailyAggregate.ts`; data from
`screens/daily/useDailyData.ts`: the cache at mount without a loading pass when it is ready, a
`daily:firstContent` perf span; every write through `ui/useEntryActions.ts`, the overviews' write
path; the right column `screens/daily/SelectionZone.tsx` over `screens/daily/DailyTodosColumn.tsx`). Left column: the day panel (`ui/DayMeetingsPanel.tsx`,
Today | Tomorrow | Google, compact: no header line, the row-layout switch in the tab row), full height. Right column: the Quick Add zone (Quick Add, always to the Inbox, collapsed to its kind buttons, or the
selected row's card; the only part that reads the selection), above the count tabs Next · Waiting · Inbox · Done (`domain/listTabs.ts`, `ui/CountTabs.tsx`) and the chosen tab's todos grouped by source item (the Inbox first, then cache
order), or the selected meeting's context panel; the hidden line under Next. A task shows when it is
open, the active context shows it, and

- due today, tomorrow or overdue (`dueDate <= tomorrow`), or
- `#next` (a retired `#now` included), or
- Waiting For with no date or a date today or earlier.

Someday and Maybe never show; Waiting For sorts last in its group. Meetings: today and
tomorrow, multi-day meetings on every covered day (`domain/meetingSpan.ts`).

**Engage** (`mode: 'engage'`, `screens/engage/`) is the doing step over the note. One owner at a time - a Project/Area, a loop or
a thread (`domain/engageOwner.ts`) - holding what its overview holds: a thread the thread lens
(`domain/threadLens.ts`), a loop `isLoopMember`, a Project/Area everything but its active loops'
members; each todo carries its relation (owe / waiting / relevant) and the meeting it was agreed
in. A todo's owner is its active loop, else its thread (`threadOfTodo`: its own thread tag, else
the thread of the meeting it was agreed in), else its item. On a meeting's page the panel shows
the meeting line with its moment - Before / During / After by time (`domain/meetingMoment.ts`'s
`momentByTime`; After for REVIEW_LOOKBACK_DAYS), or as chosen, kept per meeting while the plugin
runs (`ui/meetingMomentStore.ts`) - and the strip (`stripActions`: Mark prepped, Note from last
meeting, + Next, Reflect, Mark reviewed; at most three). A loop shows its line (since, open todos,
next meeting or + Next). "Next here" names the owner's next meeting (a tap opens its note), hidden
while it is the page's meeting and for a loop. The Now box (the current todo, else the owner's
only `#next`: details, the meeting it was agreed in as a link to its note, Done, w/f <counterpart>,
Do someday, Remove #next, Note ›/+ Note, File ›), then the tabs (`domain/engageOptions.ts`) - From
(what came out of the owner's meetings that have started, by meeting, newest first: open agreed
todos, agreements made, done todos of the reference meetings by moment; a Project/Area only on a
meeting's page), Next (the other `#next` todos), Plan (no flow state), Waiting (open Waiting For,
a thread's by the lens) and Agreements (`domain/agreementOwner.ts`), "I owe" first for threads and
loops in Next and Plan, five rows per page - then "Also here" (the Someday/Maybe count, links to
Review's "Someday / Maybe" and to the overview) and, above the footer, "Today next" (the next
timed meeting today anywhere, computed with the data, never by a timer; merged into Next here
when it is the same meeting). Engage's Quick Add records the page's meeting during and after it,
and shows the owner's tag in its grey line (`screens/engage/useEngageQuickAdd.ts`). One reducer
(`domain/engageFlow.ts`) decides every screen and tab: options, owner empty, the schedule
(`scheduleOwnerLines`: the owners of today's meetings and focus blocks that are not over, in time
order, one line each), Quick Add; the note
page's meeting (`pageMeeting`) opens From when it has rows and belongs to the note's owner only.
Writes go through `ui/useEntryActions.ts` (`setTaskFlow`, `completeTask`, `undoTask`,
`toggleTracking`), agreements through `ui/useAgreementActions.ts`; the current todo is
per-profile app state in `settings.engageCurrent` (`storage/engageCurrent.ts`), found again by
index and text. Opening follows the note (`decideOpening`): "Engage ›" > the note page's todo > the
note's owner > the stored todo's owner, with "Continue with <todo>" above the footer back to the stored todo of another owner - offered once: that opening stores what the panel shows for the note's owner (its next action, or nothing) in its place. The panel leaves to a place in
Kept through an `EngageExit` (`domain/engageFlow.ts`): App's `screens/useEngageExit.ts` opens a
thread's or loop's overview once the tab shell shows, an item's page, or the filtered Review step. The panel sits on a transparent root, so the note stays visible; it keeps its
largest height while open, because the A5 X does not reliably redraw the note where a panel
shrank. After a Done on Daily, the Current tab or an overview, `ui/useEngagePrompt.ts` offers
the owner's plan in the status slot when its last `#next` was done. Detail:
`docs/dev/history/technical-design-engage.md`,
`docs/dev/history/technical-design-engage-in-context.md`,
`docs/dev/history/technical-design-meetings-0.21.md`.

**Week and Month** share `screens/usePlanningScreen.ts` (loading, every meeting action, the
selection with its context panel and back row, the context's dimming). Both have Quick Add (to
the Inbox) or the selected meeting's card on the right, then the shared day panel (after tapping a
day), the context panel (after tapping a meeting) or **Given time**
(`ui/period/GivenTimePanel.tsx`, `domain/givenTime.ts`): two lists by scheduled time (timed:
end - start, 60 min without an end; all-day: 8 h a day for sorting, shown as days) - the Areas
(with their Projects) and the Projects without an Area, then "Loops and counterparts" (a thread
counts for its counterpart within its scope, `CounterpartOwner`) from the context's threshold up (`minMinutesOf`, Everything's `givenTimeMinMinutes`) - each with blocks,
meetings, todos done and the next todo; never the Inbox; "Worked on" for Areas and Projects with
todos done and nothing scheduled; the Tend line (threads that need tending, `needsTending`, and
loops that need a look, opening Review → Tending threads); the hidden line. In the context panel,
the slot (`ui/meetingContext/useMeetingContextSlot.ts`) keeps its own todo selection and hands
Quick Add `todoOverride`; the panel's header has "✕ Close". An owner's kind shows as
`ui/KindBadge.tsx` (small caps, right of the name) wherever it is labelled. Given time shows on Week
and Month only (the Project/Area page's line was removed in 0.24.0).

- **Week** (`screens/WeekView.tsx` header and navigation, body `screens/WeekPlanner.tsx`): left a
  chip grid (`ui/WeekGrid.tsx`, 4 × 2 chips per weekday, 2 × 2 per weekend day) or Google.
  A chip shows the meeting's card and context panel; a day header opens the day panel. Review's
  "Week ahead" step shows the same `WeekPlanner` with `rightSide="schedule-only"`.
- **Month** (`screens/MonthView.tsx`): left one row per day (`ui/MonthDaysColumn.tsx`) with only
  the hand-picked **highlights**, meetings tagged `#monthly` (the M toggle, shown as an M mark on
  two-line rows); a trailing bracket in the title is its short form (`domain/monthHighlight.ts`).
  Meetings copied from Google on the Month view become highlights. Aggregate:
  `storage/monthlyAggregate.ts`.

Week and month offsets are plain state: every visit starts on the current period. Detail:
`docs/dev/history/technical-design-daily-todo-filter.md`,
`docs/dev/history/technical-design-weekly-view.md`,
`docs/dev/history/technical-design-monthly-view.md`,
`docs/dev/history/technical-design-time-and-place.md`.

### 2.8 Weekly Review

`screens/review/ReviewScreen.tsx` is a shell: a **hub** (`ui/ReviewHub.tsx`) listing every step
with its count and last-reviewed date, and the steps themselves, one component each in
`screens/review/steps/`. The step list, order and titles live only in `domain/reviewSteps.ts`
(`REVIEW_STEPS`, stable string ids):

| Step | Kind | Component |
|---|---|---|
| Week ahead | ritual | `WeekAheadStep` (the Week screen with `rightSide="schedule-only"`, next week from Friday) |
| Meetings to close out | backlog | `MeetingsCloseOutStep` |
| Tending threads | ritual | `TendingThreadsStep` (the roster per scope, New block on top, "nothing planned" without a meeting in 14 days; detail: Quick Add above `screens/thread/ThreadSummary.tsx`) |
| Agreements | backlog | `AgreementsStep` (`domain/agreementReview.ts`: active agreements past valid-till, of an inactive counterpart, of a non-active loop, in a done/on-hold item; Keep / Change / End through `storage/agreements.ts`). Hidden from hub and walk-through while empty (`visibleReviewSteps`), still empty-stamped |
| Gmail inbox (experimental) | backlog | `GmailStep` |
| Inbox to zero | backlog | `InboxStep` (Files pane, Refile, quick-file, marks card) |
| Stalled projects, Done awaiting review, On Hold reconsideration, Neglected areas | backlog | `ItemListStep` + `ItemDetails` (master/detail, `ui/ReviewMasterDetail.tsx`) |
| Open loops (after Stalled projects) | backlog | `OpenLoopsStep` (`storage/loopRoster.ts`; counts loops without a next action or past their main date; "nothing planned"; + F block seeds Quick Add's Meeting tab; Close loop via `ui/useCloseLoop.ts`) |
| Someday / Maybe | ritual | `SomedayStep` (open Someday/Maybe todos of active and on-hold items; #next / To plan / Done / Cancel) |

The retired steps `unfocusedNext` and `weeklyFocus` keep their stored records in `settings.reviewSteps`; no step reads them.

`storage/reviewAggregate.ts` builds the lists from the cache: stalled projects and neglected
areas are Active items with no open next action (`#next`) and no open Waiting For - a plan
todo alone is no next action - with their Plan, Someday and Maybe todos offered for promotion; meetings to close out come from
`isReviewOutstanding`.

- **Data** (`useReviewData.ts`): settings, live items, shared Inbox, paths, and an aggregate
  snapshot rebuilt only on load.
- **Frozen lists** (`useFrozenStepList.ts`): a step's list is captured when it is entered and
  kept until it is left; rows acted on stay with a checkmark. Rows themselves read live data.
- **Visit and resume** (`reviewVisit.ts`): which page is shown and the visit's recap tally are
  module-level, so they survive tab switches and reopening from a note; a relaunch starts on the
  hub.
- **Record per step.** "Reviewed ›" stamps the step's `reviewedAt`; "Skip ›", "‹ Back" and
  "Overview" do not. Each visit stores the step's recap counts (`ReviewSummaryCounts`) in
  `settings.reviewSteps[id]` (`storage/settingsStorage.ts`'s `updateReviewSteps`). Backlog steps
  that are empty count as reviewed (`emptyAt`). The Review tab's dot (`isReviewOverdue`) shows
  when any active step was last reviewed or seen empty more than 7 days ago; the Gmail step
  counts only while the Gmail integration is switched on (`activeReviewSteps`).

Adding a step means one id, one `REVIEW_STEPS` entry, one count in `buildReviewStepCounts` and
one step component. A step can be opened from outside the Review screen through
`screens/review/reviewNav.ts` (`requestReviewStep(id, filter, inContext)`: App shows the Review tab via
`screens/useReviewStepNav.ts`, ReviewScreen takes the request once and enters the step itself;
the filter lists entry keys and is cleared when the step is left; `inContext`, from the Tend line
on Week and Month, narrows Review to the active context first). Review reads everything by default;
the hub's first row offers "Review only in Home" (`ReviewHub`'s `contextLine`), and while narrowed
step titles end "· in Home" and each step counts the rest as "+n in other contexts"; Reviewed and
overdue stay global. Detail: `docs/dev/history/technical-design-review-hub.md`,
`docs/dev/history/technical-design-review-master-detail.md`.

### 2.9 Status, close-out and archive

**Status.** `ItemStatus = 'active' | 'on-hold' | 'done' | 'archived'`. Projects offer Active /
On Hold / Done, Areas Active / On Hold; the parser accepts any value for either kind.
`storage/statusControl.ts`'s `setItemStatus` writes the plain statuses (the retired focus flags
pass through unchanged); Done stamps `doneAt` (cleared again on Active; editable with `setDoneDate`); an Area
going On Hold puts its Active assigned Projects on hold too (one direction only). `'archived'` is
written only by archiving.

**Area assignment.** A Project can support one Area (`area:` frontmatter, the Area's folder
name; `storage/areaAssignment.ts`). It is a reference, not a folder move. "Assign to Area…" in
the status panel arms Browse directly in its Areas list. Once assigned, the "Area: <name> ✕" pill
opens the Area (ItemDetail's `onOpenItem`); ✕ removes the assignment, so reassigning takes ✕ and
"Assign to Area…" again.

**Archive.** `storage/archive.ts`'s `archiveItem` moves the folder first, then stamps
`status: archived` and `archivedAt` at the new place, then drops the item from the cache.
Targets (`archiveTargetsFor`): a Project goes to `Archive/<doneAt year>/[<Area>/]<name>/`, an
Area merges into `Archive/<year>/<name>/` (`moveFolderMerge` checks every collision before
moving). An Area cannot be archived while an assigned Project is Active or On Hold
(`describeAreaArchiveBlock`, checked before the confirmation); assigned Done Projects are archived
first. Open marks move to the Inbox before archiving (§2.10). A merge that leaves an empty source
folder asks before deleting it. Archive is a one-way door: nothing in the app reads Archive back
(the Integrity Check is the only scanner); restoring means moving the folder by hand.

**Close-out.** A Project is archived through `screens/CloseOutWizard.tsx`, shown in the Review
tab. Full close-out has five steps (`ui/closeOut/`): Checklist, Contents, Outcomes, PDF, Archive;
quick archive runs Checklist and Archive only. Entry points: Review's "Done awaiting review"
(Close out… / Quick archive…), the Archive actions in other Review steps (quick), and "Close
out…" in the status panel.

- **Readiness** (`domain/closeOut/readiness.ts`): blockers (open todos, future meetings, a name
  collision at the target), warnings (meetings not closed out, week/month references, incoming
  links, open marks, active agreements with End all) and notices (unreadable notes, plugin opened from inside the project).
- **Plan** (`domain/closeOut/plan.ts`, `storage/closeOut/planStore.ts`): a `## Close-out`
  section in `project.txt` with the step, mode, deviations from defaults, PDF status and a
  journal. Leaving and coming back resumes; any change to contents or outcomes clears the "I
  checked the PDF" tick.
- **Layers**: `domain/closeOut/` (inventory, readiness, archive document, operation list, paths;
  pure) and `storage/closeOut/` (scan, context, PDF, execute). `execute.ts` runs the ordered
  operations (`archiveOps.ts`) one at a time, journaled and idempotent: outcome moves and link
  rewrites, then the PDF, the folder, and the `archivedAt` stamp. A failure stops without
  rollback; running again resumes.
- **Result**: the folder in the archive plus one long-term `<Project>.pdf` next to it (cover,
  linked contents, bookmarks, the project record, included note pages, an index of the rest).

Detail: `docs/dev/history/technical-design-project-close-out.md`,
`docs/dev/history/technical-design-status-archive.md`,
`docs/dev/history/technical-design-project-area-assignment.md`.

### 2.10 Lasso capture and marks

**Capture** (`screens/CaptureScreen.tsx`, `mode: 'capture'`). Opened from the lasso button
(`CaptureRequest {source: 'lasso'}`) or from a "marks to process" card (`source: 'marks'`, with a
scope and where to return). Left: `ui/capture/MarksColumn.tsx` (open marks grouped by note,
hidden when empty). Right: the picture, then `ui/quickAdd/CaptureQuickAdd.tsx`: split rows
(✂ Split at cursor, `domain/captureText.ts`), a "File to" short list
(`domain/captureFileTo.ts` plus recent destinations from `storage/destinationUsage.ts`), and Save
buttons. The page is not linked to the item; its origin is recorded instead: when the source
page is a meeting's (`storage/threadProvenance.ts`'s `meetingForNotePage`: its own note, a page
link, or its page in a shared note - one `getKeyWords` call for that page; the meetings-only
view of the page → entry lookup in §2.6), a saved todo gets that meeting as provenance (§2.4),
else the note as its `source` (§2.3).
With an owner on the page, the panel's third kind is Agreement (one item, no split): "For" chips
(`ui/capture/agreementFor.ts` - the page meeting's thread or loop, then the note's item; More…
any Project/Area) decide the file and tag; it is written through `storage/agreements.ts`.

**Recognition** (`supernote/lassoRead.ts`, `supernote/strokeRecognition.ts`). The lasso's strokes
are read once (page-size pixel points, §4 "Page-size pixels everywhere"), rebuilt as new elements
where they were drawn and recognized with the page's real size from `PluginFileAPI.getPageSize`.
The lasso picture is taken first, right after path and page, before the slower reads: on a cold
plugin start the host can drop the lasso meanwhile (error 904). One recognition runs at a time. `ui/capture/useRecognitionQueue.ts` recognizes the
selected mark plus three ahead; recognized text triggers an e-ink refresh.

**Mark for later** (`storage/marks.ts`'s `createMarkFromLasso`, run from `index.js` with
`showType: 0`, so the plugin view stays closed and the cache may not exist). A mark is one line
in the `## Marks` section of the file that owns the note (`markOwner`: the enclosing
Project/Area, else the Inbox):
`- 2026-11-05 10:42 [[Offsite prep.note]] p3 optional text ^m-20261105-104212-351`.
`storage/markStore.ts` writes these lines on one serial queue from a fresh disk read and applies
the result to the cache. Picture, strokes and recognized text live in the plugin's private data
folder (`storage/markData.ts`, `marks/<id>/`), deleted when the mark is processed; orphans are
cleaned up. The flow reads the lasso first (picture into the private temp folder, then rect,
elements, strokes) and removes the lasso box before its first file write, so the first permission
check doesn't delay the read. While a mark is saved, App starts nothing (`holdStartForMark`: no
landing, no Files pane, no cache build, no temp clean-up), so a cold start doesn't compete with the
lasso reads. A mark whose private data is missing keeps its line; its text is typed. A bookmark icon is drawn on the page (`supernote/markIcons.ts`, userData
`gtdpara:mark:<id>`), turned into a check on save and removed on discard; when the element is not
unique the change is kept in a pending list and retried. Only a problem shows
`ui/MarkOutcomeScreen.tsx`.

**Entry points.** `ui/MarksCard.tsx` ("n marks to process") under Quick Add on Inbox, Current
(this item's marks) and Review's Inbox step; it opens the capture screen through `ui/marksNav.ts`.
Close returns to the tabs as they were. Close-out reports open marks as a warning, and archiving
moves remaining mark lines into `Inbox.txt` first. The Integrity Check reports marks whose note is
missing. Detail: `docs/dev/history/technical-design-lasso-0.8.md`.

### 2.11 Integrations

Both integrations are **experimental switches** (Settings → Features, `domain/features.ts`,
read through `ui/featureStore.ts`). Off hides every entry point (Google tabs, the Gmail step and
Settings tabs); configuration stays stored. Both need the INTERNET permission, requested on first
use only.

**Google Calendar (ICS link).** `settings.googleCalendarIcsUrl` (a secret, §2.12).
`storage/googleCalendarCache.ts` fetches today plus 30 days (https only, `webcal://` upgraded),
parses with `domain/icsParser.ts` (unfolding, all-day, `TZID` via `Intl`, RRULE expansion,
`EXDATE`, `RECURRENCE-ID`), and keeps the last successful result in memory and in AsyncStorage
per profile; `fetchedAt` moves only on success, and a failed refresh keeps showing the cached
events. `ui/GoogleCalendarPanel.tsx` shows the events per surface with its own window (Daily 2
days, Week/Month their period, Current and Inbox 30) and copies one into a Project/Area or the
Inbox as a plain one-off meeting (`storage/googleCalendarCopy.ts`, end time and day count
included). Already-copied events are recognized by title, date and time and shown with ✓. Detail:
`docs/dev/history/technical-design-google-calendar.md`.

**Gmail (IMAP).** Review's "Gmail inbox" step (`screens/review/steps/GmailStep.tsx`) lists the
inbox, shows a selected email (`ui/GmailBodyPane.tsx`) and turns it into a todo or meeting: the
email text as a multi-page `.note` in `Resources/Gmail/` (`storage/gmailEmailNote.ts`,
`storage/textNote.ts`, `domain/textPagination.ts`) or an attachment saved into
`Resources/Gmail attachments/<subject>/` (`storage/gmailAttachments.ts`), attached as
`linkedFile`. IMAP runs in the native `GmailImapModule`
(`storage/gmailImapNative.ts`). `storage/gmailInboxCache.ts` keeps the list in memory and fetches
only on an explicit Refresh; bodies load on demand. Archive is optimistic: the email leaves the
list at once and the IMAP call runs in a serial background queue; on failure the email comes back
at its old place with an error. Credentials: `gmailEmail`, `gmailAppPassword` (secret),
`gmailImapHost`. Detail: `docs/dev/history/technical-design-review-gmail-inbox.md`,
`docs/dev/history/technical-design-gmail-email-note.md`.

### 2.12 Settings, profiles and diagnostics

**Settings screen** (`screens/settings/`; `docs/dev/history/technical-design-settings-tabs.md`):
mini-tabs Data, Contexts, Note setups, Input, Features, Advanced, About; Settings opens on Data
(Input: the writing help's lists, §2.4 "Writing help", no draft - every tap acts at once). The folder
fields (Data) and the Google Calendar and Gmail blocks (Features, shown while their switch is on)
edit one draft (`useSettingsDraft.ts`); each block's Save (`saveFields(scope)`) writes only its own
fields over what is stored. A folder Save clears the cache (the next screen builds it again) and a
changed Inbox folder name moves the folder first (`storage/inboxFolder.ts`, refused when the target
exists, not moved when Base or Areas change in the same save); a Gmail Save clears the Gmail list.
**Data** (`DataTab.tsx`) has the folder fields left, Run setup assistant, Profiles and Remove Kept's
data right; they wait while the folder fields are unsaved (`draft.unsaved('folders')`). **Remove
Kept's data** (`RemoveDataScreen.tsx`, `docs/dev/history/technical-design-remove-data.md`): the kinds
and rules are pure (`domain/dataRemoval.ts`); `storage/dataRemoval.ts` scans (only `kept:` store
keys, never the whole store) and removes in the order files, private folders, store - settings last
and kept when an earlier step failed; deletes in shared storage go through the native
`deleteKeptTree` / `deleteKeptFile`, which refuse anything outside Kept's own folders and data-file
names. Start fresh remounts the app like a profile switch; with no stored settings the load is a
first install (fresh-start mark set, below). Note setups save per setup (and
the Default on its own), and its Heading style (`noteHeadingStyle`) at once; the switches on
Features and Advanced write immediately. **Features** (`FeaturesTab.tsx`) holds the module switches
- `settings.modules` (`closeOut`, on by default; read through `domain/features.ts`'s
`featuresOf`/`modulesOf`, which fill a missing key from its default, and `ui/featureStore.ts`'s
`useFeatures`; close-out off passes no `onStartCloseOut` to Current and Review, so a Done project
archives directly) - and the Experimental switches. **Advanced** holds Reporting a problem (Debug
logging, "Export debug bundle", `ReportingSection.tsx`) and the tools ("Reload all files", "Run
Integrity Check", "Keep tabs in memory", "Performance tracing"; while Debug logging is on also
Simulate screen, Check screen and pages and "Update test: treat this build as 0.0.0"). **About**
shows version and build, Updates, an invitation to report problems, and the changelog ("What's
new", also offered once after an update; a newer release known from GitHub comes first).

**Updates** (`docs/dev/history/technical-design-in-app-updates.md`): `domain/updateCheck.ts` decides
which GitHub release counts (`/releases/latest`, tag `vX.Y.Z`, exactly one `kept-gtd-X.Y.Z.snplg` with
a `sha256` digest, no draft or pre-release) and whether it is newer (`runningVersion`: an alpha or
beta towards X.Y.Z is older than X.Y.Z). `storage/updates.ts` fetches the release JSON in JS and
keeps a device-wide state in AsyncStorage (`kept:updates:v1`: last check, what it found, Not
now, what was saved) with a subscribe API; `checkForUpdate` dedupes concurrent calls, and the
silent daily check only looks at the INTERNET grant (`hasPluginPermission`), never asks.
`downloadUpdate` uses the native `KeptUpdate` module (`KeptUpdateModule.kt`, its own thread):
download over https into the private temp folder with SHA-256 on the way, compare size and digest,
then copy into `MyStyle/kept-gtd/` through `.part` + rename under the first free name; the temp
file is always removed, nothing in `MyStyle` is deleted. `ui/useUpdateNotice.ts` (in App) runs the
daily check after the first screen (setting `updateCheck`, device-wide, default `'manual'`; never
while the setup assistant is open), shows the notice after What's new and the download's
messages; About's block is `screens/settings/UpdatesBlock.tsx`.

**Setup assistant** (`screens/settings/SetupAssistant.tsx`, decisions in
`domain/setupAssistant.ts`, writes in `storage/setupAssistant.ts`): Folders (existing PARA folders
suggested, what exists shown), Notes (the Default's notebook or none), Features (Simple or
Everything), Updates (daily check or only Check now; Finish asks for INTERNET when daily), Look
around first (demo space), then Finish, drawn in Settings in place of its tabs.
Finish saves through `patchSettings` (refused while settings are unreadable), creates only the
missing folders and reports them; Skip only sets `setupAssistant: 'done'`. App lands on it on the
first reorient while `setupAssistant` is 'pending', which `prepareFreshInstall` sets only on a
fresh install; Run setup assistant on the Folders tab starts it any time. ? Help goes through
`ui/helpStore.ts`. Detail: `docs/dev/history/technical-design-easy-start.md` §5.

**Persistence.** `GtdParaSettings` (`domain/settings.ts`, defaults in `DEFAULT_SETTINGS`) is one
JSON blob in AsyncStorage (`storage/settingsStorage.ts`); load fills missing fields from the
defaults; on a fresh install (nothing stored) `prepareFreshInstall` sets the What's-new marker
and the setup assistant. Every AsyncStorage key comes from `domain/storeKeys.ts` and starts with
`kept:`; a profile switch fills keys a profile file lacks from the defaults and drops keys
`DEFAULT_SETTINGS` doesn't have. The settings last read or written stay in memory
(`storage/settingsSnapshot.ts`): `peekSettings`, and `subscribeSettings` for a change. A read
that finds the same stored text returns the same object (no parse, no migrations), concurrent
reads share one, and a loaded settings object is never changed in place: a change spreads into
a new object and is saved. Components read the settings through `ui/useSettings.ts`
(`useSettings`, `useSettingsValue`), which follow the snapshot and load only while there is
none; so a page builds once with the real values, and a saved change shows at once. Recent tags, recent capture destinations and the Google Calendar
cache are AsyncStorage entries per profile (`storage/profileKeys.ts`'s `profileScopedKey`). PARA
content never goes into AsyncStorage.

**Profiles** (`domain/profiles.ts`, `storage/profiles.ts`). A profile is a named configuration;
its file is `EXPORT/kept-gtd/profiles/<id>.json`. Every setting is classified: per profile,
device-wide (`perfTracing`, `keepTabsAlive`, `debugLogging`, `notebookContentsEnabled`,
`lastSeenVersion`, `freshStart`, `updateCheck`, `activeProfileId`) or secret (`gmailAppPassword`, `googleCalendarIcsUrl` — per profile, but only
in AsyncStorage, never in a file). Switching writes the profile being left, reads the new one,
clears the caches and the return record, and remounts the shell. **Fresh start**
(`docs/dev/history/technical-design-fresh-start-profile.md`): a fresh install sets `freshStart`
(`prepareFreshInstall`); while it is set, `switchProfile` saves nothing first and also loads the
active id's file (like unreadable settings), Profiles shows Restore next to Save and asks before
Save, and Remove Kept's data starts without "Save the active profile first". Loading a profile,
Save, or `ensureDefaultProfileFile` writing a new `production.json` clears it. The setup assistant
reads the profiles folder once, after its base-folder read (`listSavedProfiles`, read-only - the
folder is never created there), and offers readable profiles on Welcome back
(`screens/settings/WelcomeBack.tsx`); Load is the normal switch. "Create demo space" writes demo
folders under `Note/kept-gtd-demo` and a demo profile, never overwriting (`storage/demoSpace.ts`).
The profile file format `gtdpara-profile` reads files saved by earlier versions. Detail:
`docs/dev/history/technical-design-profiles-demo-space.md`.

**Diagnostics.** Everything Kept exports lives under `EXPORT/kept-gtd/` and is written only
when asked for:

- **Logging** (`utils/log.ts`: `log`, `logWarn`, `logError`) goes to logcat and to an in-memory
  buffer (`utils/logSink.ts`); with Debug logging on, also to a rotating file in
  `EXPORT/kept-gtd/debug/`.
- **Debug bundle** (`storage/debugBundle.ts`): version, device, a settings summary as yes/no and
  counts, data counts, recent errors and the recent log, run through `domain/redact.ts` so no
  password, calendar link or e-mail address leaves the device.
- **Integrity Check** (`storage/integrityCheck.ts`, checks in `domain/integrityCheck.ts`): walks
  Projects, Areas, Archive and the Inbox and writes one report. Checks include load errors, `#`
  in note paths, missing linked files and default Resources folders, duplicate headings and
  abbreviations, orphaned Area assignments, interrupted close-outs, missing mark notes, renamed
  folders whose home notebook kept the old name and unsafe file names. For unsafe note names it plans fixes
  (`domain/fileNameFix.ts`); "Fix file names (n)" renames after one confirm and rewrites the
  links (`storage/fileNameFix.ts`). Everything else is report-only.
- **Performance tracing** (`utils/perf.ts`, switch `perfTracing`): one trace per tab tap,
  navigation, reopen, cold start and row tap (`tap`: from the first tap on a row to its card's
  first commit, `card:commit`, logged as `tap card screen=… ms=…`), ending after 1.5 s of quiet (15 s at most), written as JSONL
  to `EXPORT/kept-gtd/debug/perf/` with data-volume stats (`storage/perfStats.ts`). Off costs one
  check per call. Analysis: `node scripts/perf-report.js`.
- **Build and device** (`supernote/pluginRuntime.ts`, native `GtdParaRuntime`): build id,
  `versionCode` and device facts for About and the debug bundle.

**Dates and errors.** All date and time text shown to the user comes from
`domain/dateFormat.ts` (`6.10.`, `6.10. 14:05`, year only when not the current one); files keep
ISO. `domain/dateLabel.ts` and `formatReviewedAt` build relative labels on top of it. The text of
a caught error comes from `utils/errorMessage.ts`'s `errorMessage(e)`.

### 2.13 Platform and UI foundations

**Device layer** (`src/supernote/`). The device's files and host calls are split by one placement
rule (`docs/dev/history/technical-design-filesystem-split.md` §3): a fixed device path or how a path is
shown → `devicePaths.ts` (`INTERNAL_STORAGE`, MyStyle, the export folders, `displayPath`); where the
user is - the open note, the launch file, the current page → `hostContext.ts`; logging a host call →
`hostCall.ts` (`recordDebugLogEntry`, and `callHost`, the one shape of a wrapped SDK call: permission
check, start line, the call under its timeout, failed/done line, recorded outcome); a `.note`'s pages,
keywords and elements → `noteFileApi.ts`; writing under `EXPORT/kept-gtd/debug` → `diagnosticFiles.ts`;
everything else - list, stat, read, write, move, merge, delete, temp folders, `openPath` →
`fileSystem.ts`. `fileNative.ts` is internal to `supernote/`: the native `GtdParaFile` binding and the
folder-change listeners, so no module imports `fileSystem.ts` back; `lasso.ts`/`lassoRead.ts`/`strokeRecognition.ts` the lasso; `noteElements.ts` and
`sdkElements.ts` note elements; `pdfNative.ts` the native PDF writer (`GtdParaPdf`);
`textboxMetrics.ts` native text measurement; `pluginRuntime.ts` the runtime guard. Other native
modules: `GmailImapModule` (§2.11).

**Identity** (`docs/dev/history/technical-design-clean-break.md` §3): `PluginConfig.json`'s
`pluginKey` `keptgtd` = `app.json` name = `MainActivity`'s component name; `pluginID`
`nj7yssrvl7g778tz` (also `PluginRuntimeGuard.kt`'s fallback); the host gives the plugin its private
folder by `pluginID`. The Android package `eu.embodyagile.gtdpara`, the native module names, the
note markers (`gtdpara:…`), `gtdpara-profile` and `.gtdpara-tmp` keep the old name; changing a marker
or the profile format would break notes and saved profiles (`__tests__/pluginIdentity.test.ts`).

**Permissions and deletes** (`supernote/pluginPermissions.ts`). Declared: FILE:READ, FILE:WRITE,
FILE:DELETE, INTERNET (`PluginConfig.json`). Every file or network call checks its permission
right before use, through a wrapper with an 8-second timeout (the host's permission bridge can
hang without answering). A grant is remembered for the session, so later checks make no bridge
call and log nothing (the log file's own write included); a denial or timeout is not, and a
failed native file call forgets every grant, so a permission revoked meanwhile is asked again. FILE:DELETE is requested only after a confirmation that names what is
deleted (`ensureFileDeletePermission(description)`). The only deletes are `deleteEmptyFolder`
(native: empty folders only), `deleteTempTree` (only inside the private temp folder,
`getPrivateTempDir`, cleaned once per start) and the private data folder for marks
(`getPrivateDataDir`).

**Host limits** (all host behavior the SDK documentation doesn't state is collected in
`docs/dev/supernote-host-facts.md`). A keyword has at most 43 characters; every keyword Kept
writes is fitted by `domain/keywordLength.ts`'s `fitKeyword`. Linked and shared notes are created with `PluginFileAPI.createNote` and a fixed
template name (`style_white`, or a MyStyle file); a template reference from
`getNoteSystemTemplates()` does not resolve there. Creating notes works only when the plugin was
opened from a note. The e-ink panel does not always flush a change that arrives without a tap:
`utils/screenRefresh.ts`'s `requestEinkRefresh()` (debounced app-wide, two animation frames
before the native `invalidatePluginView`) and `useEinkRefreshOnLoad()` do that explicitly.

**PDF pipeline.** `domain/pdf/` (`pdfDocument.ts`, `pdfLayout.ts`, `helveticaMetrics.ts`,
`pdfSpec.ts`) lays out an abstract document (headings, paragraphs, linked rows, images, anchors
resolved in passes for the table of contents). `storage/pdfExport.ts`'s `startPdfExport` renders
note pages to PNG (`generateNotePng`, template background included) in the private temp folder,
reports progress, can be cancelled, and has the native writer (PDF 1.4, grayscale Flate images,
Helvetica, link annotations, outlines) write a `.part` file that is renamed when done. Existing
PDFs are listed, not merged.

**Styling.** `ui/theme.ts` holds `FONT` (large 22, medium 17, small 15 — the only font sizes),
`COLORS` (grayscale; `accent` is black and used only for fills and borders), `SPACING`, `RADII`
and `useThemeColors()` for light/dark pairs; `ui/commonStyles.ts` holds shared styles. Color never
carries meaning: weight, underline, borders and icons (`ui/icons.tsx`, SVG) do.

**Pagination.** No list scrolls. `ui/PagedSection.tsx` is the fixed-height list box (header,
`‹`/`›` only when there is somewhere to go, a `+N` hidden count, an optional `subHeader`) and
measures its own viewport;
`ui/pagination.ts`'s `usePagedByHeight` fills a page greedily by each row's real height, keeps the
current page across data changes, and supports `resetKey` and `jumpTo`. Sizes and the element
budget: `design-device-rendering.md`.

**Central status slot** (`ui/status/`). One strip (32 dp, 30 on a short screen), always reserved, under the TabBar and at
the top of capture and Engage (`StatusFrame`). Publishers use `useStatus(id, msg)`,
`useErrorStatus(name, error, onDismiss)` or `useStatusApi()`; kinds by priority confirm > modal >
error > warning > success > info; one message shows, `‹ n/m ›` pages through the rest.
Screen-scoped messages clear on unmount or when a kept tab hides; `scope: 'global'` ones stay. No
auto-hide; ✕ dismisses; a long text expands over the content for 3 s. Picks are modals with
Cancel, confirms carry one action plus ✕ (`ui/useStatusConfirm.ts`). `MarkWrap`
(`ui/status/StatusMark.tsx`) puts a small ⚠/✓ on the control concerned without changing layout.
Load errors that replace a pane's content stay in place (`ui/LoadErrorNotice.tsx`). Detail:
`docs/dev/history/technical-design-status-slot.md`.

**Shared building blocks.** `ui/MiniTabs.tsx` (segmented tabs with `disabled`),
`ui/wizard/WizardFrame.tsx` + `StepIndicator.tsx` (multi-step flows), `ui/ReviewMasterDetail.tsx`
(list/detail), `ui/PillButton.tsx`, `ui/ProgressBar.tsx`, `ui/StatusMarkRow.tsx`,
`ui/ClipboardTextInput.tsx` (text field with its own Select All/Copy/Cut/Paste strip, because the
native selection toolbar does not work in the plugin host), `ui/useStableCallback.ts` (stable
callbacks for memoized panels).

### 2.14 Day page (experimental)

A handwritten page per day in a yearly note (`Note/Days/Days <year>.note`), behind
`modules.dayPage`. Detail: `docs/dev/history/technical-design-day-page.md`.

**Pages.** `domain/dayPage/layout.ts` is the page's zone map (header, hours and gutter, printed
todos, writing lines with their box margin); `pageRef.ts` names notes and pages (keyword
`<date> day`) and the day source key; `storage/dayPage/dayNote.ts` finds, creates and opens
pages; `refresh.ts` writes Kept's printed elements (`kept:day:print:<role>:<id>`) through
`supernote/pageEdits.ts`'s `replaceManaged`; the template is drawn natively
(`DayTemplateRenderer.kt`). Daily's day panel carries the Page pill (`ui/dayPage/`, `ui/NotebookPill.tsx`).

**Pen-up capture** (`storage/dayPage/capture.ts`). Registered headless from `index.js` and App
while the module is on (`supernote/penUpListener.ts`). The pen-up handler only notes each stroke
in an in-memory record (`domain/penUpRecord.ts`) and queues work; the pen is never blocked. A
box, gutter line or dot is classified by `domain/dayPage/ink.ts`; `rows.ts` is the pure commit
state machine (event → next row state + effects), and capture executes the effects: recognise
(`strokeRecognition`, `text.ts` like Quick Add), file (`filing.ts`, through `itemMutations`),
restyle the user's stroke (colour feedback), mark, replace the ink with a text box
(`rowWrites.ts`), read the text box back. Rows are kept in `<private>/day-page/record-<year>.json`
(`record.ts`).

**Host queue and page-write gate** (`domain/hostQueue.ts`, `domain/pageWriteGate.ts`). Every job
that talks to NOTE - capture steps, the write window, the Page pill's printing - runs one at a
time on the capture's host queue; every page edit (several calls: save, delete, insert, modify,
save) holds the gate from its first change to its save.

**Write window** (`storage/dayPage/writeWindow.ts`). When Kept opens over a day note, after the
cache refresh: failed and cut-off rows run again, pending colours and replacements are applied,
today's printed elements are rewritten, and today's text boxes are read back (an edit is taken
while the item reads as Kept wrote it, else Kept's version wins and the status line says so).
Page writes happen only in the note open in NOTE.

**Marks.** A row read as too little becomes an ordinary open mark from its strokes
(`createMarkFromStrokes`, `source: {kind: 'day'}`), without a picture or bookmark; the marks
screen draws it (`ui/capture/StrokePicture.tsx`) and, on Save or Discard, settles the row
(`settleDayMark`) instead of changing an icon.

---

## 3. Architectural rules

These rules are binding for every change. A deliberate exception says why in a comment at the
place it happens.

**Layers and purity**

- `src/domain/` stays free of React Native, `sn-plugin-lib` and I/O — no exceptions. I/O and all
  writes live in `src/storage/`, device and native calls in `src/supernote/`, UI in `src/ui/` and
  `src/screens/`. `storage/` never imports from `ui/`. ESLint enforces the import direction
  (`.eslintrc.js`): `domain/` only `domain/`; `utils/` nothing above it; `supernote/` no
  `storage/` or UI; `storage/` no UI; `ui/` no `screens/`.
- A screen holds layout and handlers; logic that more than one screen needs goes into a hook
  (`ui/`) or a module (`storage/`, `domain/`), never into a second copy.

**Files and data**

- **Files are the single source of truth.** Task, Meeting, scope and mark content
  lives in the data files; AsyncStorage holds configuration and per-profile UI conveniences only.
- **Identity is the folder.** No synthetic ids; a Project/Area is referenced by its folder name
  (`area:`) or path. The data files stay `.txt` with Obsidian-flavored Markdown content.
- **One tag mechanism, one field mechanism.** Typed meanings are `#tags` in the text: flow
  state, waiting-on, meeting tracking, highlights, focus blocks, context and abbreviations. A new typed
  meaning is a new reserved word or a nested `type/…` form (and an entry in `RESERVED_BARE_TAGS`
  or `isContextTag`). Data Kept records about an entry (due, created, completion, provenance)
  are trailing `[key:: value]` fields, parsed like links. Never a second syntax for the same
  meaning. Derived fields are recomputed from the text and fields (`domain/taskEdit.ts`,
  `deriveMeetingFields`), never edited on their own.
- **Retired features leave rollback shims.** When a feature is retired, what an older version
  reads stays where it was: its frontmatter lines are parsed and written back byte for byte (the
  focus flags, `RetainedFocus` in `storage/projectFile.ts`), its sections are owned by no save
  (`## Weekly Goals`/`## Monthly Goals`), its tags keep a meaning without being rewritten (`#now`
  reads as `#next`), its settings stay in `DEFAULT_SETTINGS` marked `@deprecated` so settings and
  profile files keep them, its stored layout pieces stay valid types (`goals`), and stored review
  records stay. Nothing is written by an update itself. Round-trip tests
  (`__tests__/domain/rollbackShims.test.ts`, `__tests__/scenarios/rollback.test.tsx`) guard this.
- **Span-scoped writes.** New file content is its own `## ` section (or frontmatter key) read and
  written with `getSpan`/`setSpan` (`readSectionLines`/`writeSectionLines` for a section a feature
  parses itself). Never parse and regenerate a whole file.
- **Frontmatter saves** take one `FrontMatterFields` built from `frontMatterOf(item)` plus the
  change, so no save clears a field it did not mean to change.
- **Format changes** need a parser change, a serializer change and a round-trip test; must read
  files written by every older version; and need an Upgrade note in the CHANGELOG.
- Unknown lines survive but move to the end of their section; never design a feature that depends
  on their position.
- **Secrets** (passwords, private calendar links) never go into a file, a log, a debug bundle or a
  profile file. Every new setting gets a default in `DEFAULT_SETTINGS` and a classification in
  `domain/profiles.ts`.
- **Settings in components.** A loaded settings object is never changed in place: a change
  spreads into a new object and is saved. The Current page's components read settings through
  `ui/useSettings.ts` (the in-memory snapshot, §2.12); a screen that loads them itself gets the
  same object back while nothing changed, so setting it as state renders nothing.
- **A tap selects without redrawing the list.** The selected row lives in `ui/selectionStore.ts`
  (`useSyncExternalStore`): a row reads only its own state (`useSelectedMode`), so a tap re-renders
  the two rows that change and the card, never the list; lists get stable props and are memoized
  (docs/dev/history/technical-design-calmer-screens.md §3.1).
- **File changes are visible.** Moves, overwrites and deletes are confirmed before and reported
  after (`domain/fileChangeText.ts`). A delete needs a confirmation naming it, then FILE:DELETE,
  then `deleteEmptyFolder`. Temporary files only in the private temp folder. Everything Kept
  exports goes under `EXPORT/kept-gtd/`.

**Cache and write paths**

- The cache must be reproducible from a rebuild: a new `CachedItem` field is derived from the file
  alone.
- **Data files are written only through `writeDataFile`** (storage/dataFileWrite.ts), never with
  `writeTextFile` directly, so an edit made outside Kept is never overwritten unasked.
- **Cache arrays and entries are replaced, never changed in place**: a change maps or spreads into
  a new array of new entries (`storage/itemMutations.ts` hands every mutation a copy). Derived
  indexes are in-memory and keyed by those arrays (`domain/provenance.ts`'s lookup table per
  meetings list, in a WeakMap), so a changed file brings a new array and thus a new index.
- **Write-through is not optional.** Write the file first, then the cache, in the same operation,
  so a failed write never leaves the cache claiming a change. Every cache mutation calls
  `notifyCacheChanged()`.
- **Screens never poll or refresh the cache by hand.** They read items through `useCachedItems()`
  and the Inbox through `useCachedInbox()`; they never `setItems(cache.items)` (the cache mutates
  in place, so that is a no-op).
- **Create and change tasks and meetings only through `storage/itemMutations.ts`.** No Task or
  Meeting literal, no "Inbox or item?" branch in a screen.
- Reads prefer the cache (`findCachedItem`, `ensureItemCached`, `getCachedData`). A screen that
  needs cross-project data reads the cache and builds it only when none exists; it never scans
  the file system per item. Live folder listings (the Files pane) are the exception.
- **Address the Inbox through `paths.inboxFolder`** of the cache's or `resolvePaths`' paths, never
  `paths.base`.

**Editing and moving**

- **One move path.** Every move of a task or meeting to another Project, Area or the Inbox goes
  through `storage/entryMove.ts`'s `moveTask`/`moveMeeting`, which also moves or re-points the
  note. Closing an entry from outside its own screen goes through `storage/itemMove.ts`.
- **One task change path.** A Task is built or changed only through `domain/taskEdit.ts` (and
  `storage/itemMutations.ts`'s `buildTask`/`applyTaskEdit` on top of it), never by spreading
  derived fields or toggling `done` by hand; `npm run code-health` reports `deriveTaskFields`
  outside `src/domain/`.
- **One edit and arm state.** A screen's edit target and Files-pane arm come from
  `ui/useEditTarget.ts`; every handler that switches or ends the edit goes through it, so
  save-then-switch applies everywhere. Close an edit on confirmed success, never on "the call
  finished".
- **Index safety.** When a list is filtered for display, compute each row's index against the full
  array first and filter afterwards; every mutation indexes into the full array.
- Filing targets come from the Files pane's Browse root or an abbreviation match; Resources is
  never a filing target.

**Styling**

- All font sizes come from `FONT` in `ui/theme.ts`; no literal `fontSize`. A new size needs a
  reason against the three-size rule. Shared colors, spacing and radii come from `ui/theme.ts`.
- Grayscale only: color never carries meaning.
- No scrolling lists: use `PagedSection`. Rows that can wrap account for their real height.
- Check a fixed-width field or chip against the target device (`design-device-rendering.md`) and
  the *longest* real value it must show in full.
- Keep every `TextInput`, and what the user needs while typing (its Save/Cancel, a validation
  mark), in the upper two thirds of the screen, above the keyboard/handwriting panel. Quick Add
  sits above the list it adds to.
- A `ScrollView` that holds a `TextInput` next to other `Pressable`s needs
  `keyboardShouldPersistTaps="handled"`, or the first tap on a button only blurs the field.
- Content that appears without a direct tap calls `requestEinkRefresh()` or
  `useEinkRefreshOnLoad()`.

**User-facing messages**

- Every error, warning, confirmation, pick state and success message goes through the central
  status slot (`useStatus`/`useErrorStatus`/`useStatusApi`). No new inline "⚠ …" line, no
  `Alert.alert`. The only exception is a load error that replaces a pane's content
  (`LoadErrorNotice`).
- Mark the control concerned with `MarkWrap` (⚠ or ✓) when there is one; the text belongs in the
  slot.
- Every publisher has a stable id (`'<screen>.<purpose>'`); a component that can be mounted twice
  needs a per-instance suffix (`useErrorStatus` adds one).
- Dates and times shown to the user come only from `domain/dateFormat.ts`; files keep ISO.
- The text of a caught error comes only from `utils/errorMessage.ts`'s `errorMessage(e)`.
- Log only through `utils/log.ts`; never `console.*`. Every caught error is logged, rethrown or
  carried on as text (`errorMessage(e)`), or its catch says why not: `// silent: <reason>`
  (`npm run code-health`). Errors shown in the status slot are logged there.

**Navigation and lifecycle**

- Navigation is the tab model in `App.tsx`. A new persistent screen is a new `AppTab`, not its
  own header or back button; "✕ Close plugin" lives only in `TabBar`. Full-screen modes are
  `capture`, `focus` and `engage`; overlays (help, thread overview, mark outcome) leave the screen behind as
  it is.
- `reorient()` is the one place that decides where the plugin lands when it opens or comes back,
  and the one place that starts the cache refresh.
- A kept screen does its "on show" and "on hide" work through `ui/screenActivity.ts`, not
  through mount and unmount.

**Reusable building blocks**

- What belongs to a thread or counterpart is decided only by `domain/threadLens.ts`, what
  belongs to a loop only by `domain/loops.ts`'s `loopRelation`/`isLoopMember`: the overviews,
  the "Since last time" piece and Engage ask them, never a rule of their own.
- Anything that produces a PDF builds a `domain/pdf` `PdfDocument` and goes through
  `storage/pdfExport.ts`. No second renderer, no direct call to the native writer.
- Multi-step flows use `ui/wizard/WizardFrame` + `StepIndicator` and keep their state in a
  span-scoped section of the item's own file (as `## Close-out` does), so they survive leaving
  the plugin.
- File moves that can fail halfway go through an operation list with a journal (the
  `archiveOps.ts`/`execute.ts` pattern): shown before running, idempotent, resumable.
- Lists use `PagedSection`, messages the status slot, rows `TaskRow`/`MeetingRow`, adding and
  editing `QuickAddWidget`, picking a file or item the Files pane's arming.
- A Project's or Area's home notebook comes from `storage/homeNotebooks.ts`'s `homeNotebookOf`
  (screens through `ui/useHomeNotebooks.ts`); its name only from `domain/homeNotebook.ts`'s
  `homeNotebookName`.
- A notebook's keywords and headings are read only through the page index
  (`storage/notebookPages.ts`, one read per file and modification time), and which section a page
  belongs to only through `storage/pageSection.ts`'s `pageSectionOf`: the Notebook tab's
  Contents, Engage and Capture share both.

**Code and verification**

- Comments say what the code does and why, never when or what it replaced: no dates, no "used
  to", "previously", "no longer" (`scripts/code-health.mjs` reports them). History lives in git
  and `docs/dev/history/`.
- A new export of `src/supernote/` goes where the placement rule of §2.13 puts it; a wrapped SDK call
  uses `hostCall.ts`'s `callHost` unless it does more than its shape (createNote, openPath).
- A new source file stays at or below 1,000 lines. Longer existing files are listed in
  `scripts/code-health-baseline.json` and may only shrink (`--update-baseline` ratchets them
  down).
- Pure logic gets Jest tests in `__tests__/`. Before committing, run the tier that covers the
  change (`DEVELOPMENT-POLICY.md` §7; `npm run check` runs everything).

---

## 4. Why it is built this way

**Files as the source of truth.** The user's data must outlive the plugin and stay readable in
Obsidian or any editor. That is why every piece of PARA content, including scope, marks and the close-out plan, lives in the data files rather than in AsyncStorage, and
why the identity of an item is its folder. Renaming an Area does not update Projects that name
it; that is accepted, because there is no hidden id to reconcile.

**Span-scoped, forgiving parsing.** Users edit the files by hand. The parser therefore never
throws on messy input (several flow tags, unknown status values, extra lines), and a save
touches only its own section, so a hand-written paragraph or a foreign section survives every
plugin write.

**You type tags, Kept writes fields.** A second syntax for the same meaning would fragment
what users type and what Obsidian shows. What users type or tap is a plain Obsidian tag (nesting
with `/`); the cost is accepted lossiness (a waiting-on name becomes a slug). What Kept records
on its own (dates) is a Dataview field at the end of the line, which the Obsidian Tasks plugin
(Task Format: Dataview) and Dataview read, and which stays out of the typed text.

**A cache, kept honest.** Reading every data file on every screen open is too slow on the device
once there are dozens of items. The cache trades a small window of staleness against external
edits for responsiveness; the stamp-based refresh on every open closes most of that window, and
"Reload all files" closes the rest. In-place mutation plus a change notification keeps memory and
work low while making re-renders reliable.

**One path for each kind of change.** Copies of "add a task", "move an entry" or "edit state"
drifted apart in the past and produced real data bugs (fields lost on save, notes left behind on
a move, wrong rows edited under a filter). `itemMutations.ts`, `entryMove.ts`, `useEditTarget.ts`
and `FrontMatterFields` exist so a fix lands once and applies everywhere.

**Moves append first.** A duplicate is visible and easy to clean; a lost item is not. Every
move, filing and close-out operation is ordered so an interruption errs towards duplication and
can simply be run again.

**E-ink first.** Scrolling, animation and moving layouts cost full refreshes and attention on
e-ink. Lists page instead of scroll and keep a fixed height; one status strip with a fixed place
replaces dialogs and inline warnings; color never carries meaning; inputs stay above the
handwriting panel; refreshes are requested explicitly when content changes without a tap.

**Few, deliberate choices.** Every entry is a conscious choice (`design-philosophy.md`): no
recurring meetings, no automatic filing, abbreviation tags only *offer* a destination, focus
blocks are entered by hand, and Done is a status someone sets. Contexts, not a separate focus
choice, decide what Daily shows: a busy project cannot flood a context it is not part of, and
the hidden line always says how much is left out.

**Contexts are for doing; the review sees everything.** The Weekly Review ignores the active
context unless the user narrows it ("Review only in Home"): a review that silently skips what
another context holds would let commitments slip. Reviewed marks and the overdue date stay
global either way. A context is written as Show and Except, not as two alternative lists: Show
names where and what, Except is a plain cut-out that always wins, and one switch ("Only inside the
selected areas and projects") turns "either" into "both".

**Review as a walk, not a report.** The Weekly Review fixes things where they are found. Lists
freeze while a step is open, so rows don't vanish under the user; each step keeps its own record,
so a partial review still counts, and empty backlog steps count as done.

**Archive as a one-way door.** Archiving moves the folder and stamps the status together, so
the app never shows an "archived" item in Projects. Nothing reads Archive back, which keeps scans
small and the active lists clean; the close-out PDF is the long-term, device-independent record of
a finished project.

**One setup per thing.** What a user keeps notes about - a sparring partner, a client, a kind of
workshop - is one Note setup with a page per kind of item, not one rule per kind of item: the
tags, where notes go and tracking are said once, and most pages simply follow the Default.
Notebooks are shared for everything a setup covers. When several setups match, a fixed order
(thread first for meetings, loop first for todos) gives the default and the confirm offers the
other place once; the note link then decides for good, so nothing moves.

**Integrations stay optional and one-way.** Google Calendar and Gmail depend on outside
services, so they sit behind experimental switches, fetch only on request, and copy into
Kept's own format. A copied meeting or email becomes ordinary file content with no link back;
deduplication by title, date and time avoids a schema change for event ids.

**Secrets and exports stay contained.** Debug bundles go to public issues, so they carry counts
and yes/no facts, pass through redaction, and never include secrets. Profiles are shareable files
for the same reason: secrets stay in the app's own storage.

**Page-size pixels everywhere.** Kept is built against `sn-plugin-lib` 0.2.3, pinned
exactly, and requires the plugin firmware that goes with it (A5X/A6X Chauvet 2.27.42, Manta/Nomad
Chauvet 3.30.45 or later). With it every coordinate the SDK reads or takes - stroke points, lasso
rect, geometry points, text boxes, recognition size - is an Android pixel on the page's real size
from `PluginFileAPI.getPageSize`. Kept uses no EMR coordinates, no `PointUtils`, no
`Element.maxX/maxY`, and `getPageDisplaySize` for nothing but diagnostics. Ratta changes such
semantics without a major version, so a library upgrade is always a deliberate step with a device
test.

**Updates are downloaded, never installed by Kept.** An InkHub review takes long, so Kept tells
users about new releases itself - but only official GitHub releases of this repository, read
through the public API without an account, and only by hand or once a day when the user switched
that on (off by default). It saves the checked `.snplg` to `MyStyle/kept-gtd/` and leaves
installing to the Supernote's own Settings → Plugins → Add plugin, so a build only ever gets on the
device through the host's installer, and the user decides when. Pre-releases are not offered.

**Native code only where the host has no API.** Moving and merging folders, statting files in
bulk, measuring text, writing PDFs and talking IMAP are native modules because `sn-plugin-lib`
offers nothing for them; everything else uses the SDK, so the plugin keeps working across host
updates.
