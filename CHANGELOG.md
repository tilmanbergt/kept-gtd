# Changelog

All notable changes to Kept GTD (formerly gtdpara) are listed here, newest first.
Versions follow [Semantic Versioning](https://semver.org/) (`0.MINOR.PATCH` until 1.0):
MINOR = new features or behavior changes, PATCH = bug fixes only.

Each release has up to six sections: **New**, **Changed**, **Fixed**, **Experimental**,
**Removed** and **Upgrade notes**. Upgrade notes appear whenever a release changes how settings
or your project/area files are stored.

## [Unreleased]

### Experimental
- Day page: a handwritten page per day in a yearly note (`Note/Days/Days 2026.note`), drawn on its
  own template: a header with the date in bold, the week and the last refresh, the hours with
  quarter-hour ticks and half-hour dashes, Kept's meetings of the day as black bars with their
  title, and up to ten printed todos - from Daily's Next list or only those due, under the context
  chosen on Daily, never one written on that page. Page layouts set the hours, line height, printed
  todos, fonts and the side kept free for the toolbar, one per weekday (a Workday and a Weekend,
  say); a page keeps the layout it was made with. Daily's day panel has a Page pill on Today and
  Tomorrow: **+ Page** starts the day's page, **Page** opens it, **‹ Page** leads back when Kept
  was opened from it. Kept refreshes the printed part of today's page whenever it opens over it.
  Write a todo on a line and draw a box in its margin: Kept reads it in the background and files it
  (to the Project or Area its abbreviation names, else the Inbox) with the day page as its source;
  a gutter line beside the hours makes a meeting at that time. A tall box over two or three lines
  takes them as one todo. The box turns dark grey, then black - or light grey when almost nothing
  was read, and the line waits as a mark in Daily's Inbox tab, drawn from its strokes; saved there,
  the box turns black. A dot in a black box (or right away, or when Kept opens) replaces the
  handwriting with a typed text box (`☐ Call Lena`), a meeting with a bar like a printed one; an
  edit in that text box goes back into the todo or meeting with the next dot or when Kept opens;
  changed in Kept as well, Kept's version wins. Opening Kept over the day note retries lines that
  failed. Off by default: switch it on in Settings → Features; layouts, folder, colour feedback and
  **Remove unused…** day templates are in Settings → Note setups → Day page. Remove Kept's data
  lists the day templates and capture record.

## [0.26.0] — 2026-12-16

### New
- Writing help in Quick Add: after handwriting recognition writes a word, the strip over the tabs
  checks it. A tag close to one you use (`#Iena`, `#sparrlng`) gets a suggestion - **→ #Lena**,
  **Keep** and a clipboard square for **All · Copy · Cut · Paste** - and unfinished tags are
  completed from your own tags, abbreviations (in capitals, `#GR`) and the active loops and
  counterparts of the place - also new ones nothing is tagged with yet; after a slash only the
  rest, **/Jordan**. What you wrote keeps its letters. A tag you corrected once is corrected the
  same way next time ("read as #lena", with **Undo**). When all tags are known, the strip says
  where the item's note page goes (`#daily: Website/Meetings/Daily 2026.note`, `Project home note:
  Atruvia/Atruvia 2026.note`). + Add with a suggestion still open asks once; a second + Add saves
  as written. Also in the note title, the agreement words and lasso capture. In a date or time
  field a look-alike letter (`g` for 9, `O` for 0) is read at once, and a time with two readings
  is offered on every change.
- Dates and times are read from handwriting: `9.ll.26` becomes 2026-11-09, `l5,3O-l6` becomes
  15:30-16:00, always shown ("read as Mon 9 Nov 2026") with **Undo**; `3-4` and `15,3` offer both
  readings. The date strip leads with the full date and weekday, the meeting's time field gets a
  strip with the length, and a new meeting shows "past" or "overlaps …" when it does.
- The usual time of a thread or loop: the date strip offers its usual day ("Tue 17 Nov") and the
  empty time field its usual time ("14:00 – 14:45 · 45 min"); each fills only its own field.
- Settings → Input: the learned corrections (✕ forgets one) and tags used once that look like a
  typo, each with → to fix that one line or Keep. The Integrity Check reports the same tags.
- Help pages now have diagrams: the states of a todo (Tags), how Projects and Areas hold todos,
  meetings, threads and loops (Projects and Areas), how pages flow into a note file (Note setups),
  and a meeting before, during and after (Meetings).

### Changed
- PRIVACY.md now also says which files Kept reads outside your folders: a file you link from the
  Device tab, a background from MyStyle, and the note or document you opened Kept from.
- Quick Add is one form for writing: the text, title or words in one field over two lines (still
  one line in the file), below it a calendar and **w/f** for a todo, date, time and **F** for a meeting,
  valid till for an agreement, and in the last row the clip, the grey line, **✕** and **+ Add**
  (**✕** and **Save** while editing - there is no Cancel).
  The kind tabs, the flow chips, the tag chips and **M** left the box: the kind comes from the
  **+ Todo** / **+ Meeting** buttons (**✕** shows them on every screen), `#next` and `#someday` are
  offered on the strip, and Next, Maybe, **M** and delete are on the item's card. The box keeps its
  height.
- The strip above Quick Add offers suggestions - `#next`, `#someday`, recent tags, abbreviations,
  and **This file** when you opened Kept from a file - or **All · Copy · Cut · Paste**, which
  shows by itself while text is selected; a drawn clipboard and lightning bolt switch between them.
  The file Kept was opened from is no longer linked unless you tap **This file**. The strips' and
  the form's icons are drawn in black instead of emoji.
- The date and time strips lie over the text field's second line: a meeting's time strip sets the
  length (**1 h**, **−30′**, **+30′**), moves it (**‹ 30′**, **30′ ›**) or makes it a whole day
  (**1 d**); a button that can't act is greyed. A warning ("⚠ past", "⚠ Team sync 15:00") shows on
  the strip, a warning sign in the row. The usual slot of a thread or loop is behind the lightning bolt. The lasso
  capture's time field has the same strip.
- While the status line shows an error or a question, Quick Add's strips stay hidden.
- Quick Add starts closed on Daily, Week, Month, a project's or area's page and the Review's Inbox
  step: large **+ Todo**, **+ Meeting** (and **+ Agreement**, **+ Note**) buttons, on two rows where
  the width ends (Nomad portrait), open the kind you need, with the
  cursor in its field; **✕** closes it and drops what you typed (tapping elsewhere keeps it);
  **✕** in an edit drops the changes and shows the card again; after **+ Add** it closes again.
  The box keeps its height, so nothing below moves.
- The todo, meeting and agreement cards show everything on one page, no **More ›**: the kind, the
  place's abbreviation (`GR ›`, a tap opens it), the refile arrow where a Files pane is there, and
  the state on the first row - a todo's flow state and due date (`next · due 5.11.`), a meeting's
  date and time (`Thu 19.11. 15:00-16:30 · over`); the title over two lines with its origin or
  thread at its foot; then the todo's done box and **Next · w/f · Someday · Maybe** (**Sd** · **Mb**
  on a narrow screen), the meeting's **P/R · M · F · Reflect**, and on the right the notebook (with
  + until the note exists), the clip (with + to link, filled once linked - unlinking is in Edit),
  delete, **New from this** and **Cancel meeting**, asking once, before a meeting starts. Delete
  and Cancel meeting are only on the card. A tap on the title edits. Rows and Daily's group
  headings no longer open the project or area; the card's place link does.
- After **+ Add** on Daily or a project's or area's page, the box shows the new item's card; its
  **+ Todo** / **+ Meeting** starts the next one for the same place (on Daily with the place's
  abbreviation tag).
- An agreement has one way to change: a tap on its words, or **Change**, writes a new version and
  ends the old one. The agreement card has no Edit.
- Daily links a file to a todo or meeting from its card: the clip opens a file picker in place of the
  todos.
- One origin per todo: the meeting it was agreed in, or else the note it was written in or captured
  from, written as `[source:: …]` and shown on the card as `↳ <note> ›` (or the todo whose note it
  is). Lasso capture no longer links the page you captured from (**Link to this page** is gone).
- An empty todo text or meeting title offers **Thread** and **Loop** (and **Paste** with text on the
  clipboard): a tap lists the tags of your thread or loop setups, and one more tap writes
  `#sparring/` for the writing help to finish.
- Quieter rows on Daily and a project's or area's page: a todo's title keeps your words and tags;
  `#next`, the due date and the waiting-for tag move to one grey note on the right ("due 5.11.",
  **due today**, "w/f Lena"). The notebook icon shows only where a note exists; creating a note and
  linking a file happen on the card.
- Count tabs over the todos: Daily shows **Next**, **Waiting**, **Inbox** and **Done**, a project's
  or area's page **Next**, **Waiting**, **Plan**, **Someday** and **Done**, one list at a time, each
  with its number. A bell with a number on Daily's Waiting and Inbox counts what is due today or
  earlier. A todo you tick stays struck through in its list until you change the tab or leave the
  page; **Done** lists what you finished today (on a project's page: in the last 14 days).
- Daily's **Inbox** tab lists everything in the Inbox: marks to process, todos and meetings, past
  ones too, all counted and never hidden by a context. The Inbox's todos no longer show under Next.
- The Inbox card: tap an Inbox item and **File to** suggests up to four places - the abbreviation you
  wrote as a tag, the projects and areas that use its tags, the places you filed to lately. A tap
  files it, with **Undo** in the status line, and the next Inbox item opens.
- On the Inbox card, **More…** lists every active project and area, **Someday / Maybe** parks a
  todo (it stays in `Inbox.txt` and shows in the Review's Someday / Maybe step), and **→ New
  project** makes a project from a todo: name and abbreviation prefilled, created only when you tap
  **Create project**.
- Daily's schedule has no summary line any more; its one-line/two-line buttons sit next to Today
  and Tomorrow.
- Week and Month: Given time is one line per owner; a tap shows its card with the details and
  **Open ›**.
- Engage is quieter: no section line and no "Loop since" line; the current todo offers w/f,
  **Someday**, its note and **More ›** (Remove #next, the linked file).
- A tap on a row shows its card faster: the list no longer redraws for it.
- A project's or area's page keeps to the work: abbreviation, scope, status, Close out / Archive and
  Assign to Area move to **⚙ Settings**, next to **Notebook** and **Engage ›** under the Files pane
  (**Close** returns). The header names the kind, a project's area (a tap opens it) and the
  abbreviation; the scope shows under it only when there is one. The time given this week stays on
  Week, Month and the owner card.
- The left side of a project's or area's page shows only the tabs with something in them - Threads,
  Loops (Projects on an area), Notebook - plus Files, and opens on the first of them; the Schedule
  shows while there are meetings.
- **⚙ Settings → Show on this page**: Threads, Loops, Agreements, Schedule, Notebook (and Projects on
  an area) each **Auto**, **Always** or **Never**, and where the left side opens. A hidden part with
  something in it says so ("Never · 2 loops").
- Messages in the status line go by themselves: what was saved after 8 seconds, a message with
  **Undo** after 16 seconds, and a new one replaces the one before. Questions, errors and warnings
  stay until you answer them.
- Lists without a heading (Daily's todos, the Inbox, a page's todos, Engage's tabs) start right
  under their tabs. A row with the page and its arrows (`‹ 1 / 2 ›`) shows under a list only when it
  has more than one page.
- For contributors: `SECURITY.md` says how to report a vulnerability privately and what Kept
  touches; `docs/dev/promises.md` says what Kept GTD promises and how well each promise is kept.

### Fixed
- Tag completion shows whenever the cursor rests right after an unfinished tag: while you type it
  letter by letter, after handwriting, or when you put the cursor there.
- After **+ Add to …** with an abbreviation tag, only Daily starts the next item with that tag;
  other screens start it empty.
- Processing marks: **Save & next** selects the next mark again, also when the list was reloaded
  in between.
- A project's or area's page: the last todo of a page is no longer cut off at the Agreements line.

### Removed
- The **Inbox** tab: the Inbox lives on Daily's **Inbox** tab, and the Review's Inbox to zero step
  works on the same list and card (no Files pane there any more).
- The **hide done** / **show n done** switch on a project's or area's page: the Done tab replaces
  it.

### Upgrade notes
- Todos can carry a `[source:: …]` field at the end of their line (the note they were written in);
  older versions keep it untouched. Meeting lines don't get one. Items that link the page they were
  captured from keep that link.
- Projects and areas can carry a `show:` line in their header (what you choose under Show on this
  page). Kept writes it only when something differs from the default; older versions keep it
  untouched.
- **The Inbox now lives on Daily**: tap **Inbox** over Daily's todos. Every link that opened the Inbox
  tab opens it there. `Inbox.txt` stays where it is and as it is.
- The project page's and the Inbox tab's "hide done" choices are no longer used. They stay in your
  settings, so an older version still finds them.

## [0.25.1] — 2026-11-03

### Upgrade notes
- **Kept GTD 0.25 is a new install, not an update.** Coming from 0.24.0 or earlier: don't install it
  yet. In your current Kept GTD, follow the 0.24.0 upgrade notes first: process open lasso marks, save
  each profile once, note your Gmail app password and calendar link, run Settings → Data → Remove
  Kept's data with *Kept's data files* and *Saved profiles* unticked, then uninstall it. Then install
  this version and open Kept: it finds your saved profile and offers to load it (later: Settings →
  Data → Profiles → Restore). Your notes, data files and saved profiles stay where they are. Uninstall
  the old Kept GTD before you install this one; don't run both side by side.

### Fixed
- After a fresh install, your saved profile couldn't be loaded (Production showed as active, without
  Switch). Kept now offers to load it when you first open it, and never overwrites it with the fresh
  settings without asking.
- On the very first start, a permission dialog answered after a few seconds no longer counts as
  refused; the setup assistant asks for file access first and explains it.
- Kept GTD 0.25.0 didn't start after installing: its package was built wrong. This version starts
  normally; if you installed 0.25.0, uninstall it and install this one.

## [0.25.0] — 2026-11-03

### Upgrade notes
- **Kept GTD 0.25.0 is a new install, not an update.** Coming from 0.24.0 or earlier: don't install it
  yet. In your current Kept GTD, follow the 0.24.0 upgrade notes first: process open lasso marks, save
  each profile once, note your Gmail app password and calendar link, run Settings → Data → Remove
  Kept's data with *Kept's data files* and *Saved profiles* unticked, then uninstall it. Then install
  0.25.0, run the setup assistant and Switch to your saved profile (Settings → Data → Profiles). Your
  notes, data files and saved profiles stay where they are. Uninstall the old Kept GTD before you install 0.25.0; don't run both side by side.

### Changed
- Kept GTD now installs as its own plugin; settings start fresh (your files and saved profiles are
  untouched).

### Removed
- Copying profiles from the old `EXPORT/gtdpara` folder.
- The Tag Rules migration: profiles saved before 0.15 need loading and saving once in 0.24.0.
- "Old gtdpara folders" in Remove Kept's data.
- Typing old lasso marks from the picture.

## [0.24.0] — 2026-11-03

### Upgrade notes
- **The next version, 0.25.0, is a fresh install**: it comes as a new plugin next to this one, so this one's
  settings don't carry over by themselves. To keep everything, in this version:
  1. process your open lasso marks (Mark for later), since their pictures live inside this plugin;
  2. switch to each profile once and tap **Save** (Settings → Data → Profiles), so every profile file is up to date;
  3. note your Gmail app password and your calendar link - profiles never hold them;
  4. run Settings → Data → **Remove Kept's data** with *Kept's data files* and *Saved profiles* left
     unticked, then uninstall this plugin.

  Your notes, your `.txt` data files and your saved profiles stay on the device; 0.25.0 loads the profiles.
- Contexts: nothing to do. Your contexts keep working as before; the new switch is optional and your files
  are unchanged.
- Updates: nothing to do. The daily update check is off until you switch it on (Settings → About); Kept
  goes online for it only when you tap Check now or Download.

### New
- Kept tells you about new versions on GitHub and can download them into MyStyle/kept-gtd, ready to install
  from the plugin settings (check by hand, or once a day if you switch it on). Settings → About → Updates;
  the setup assistant asks once. Releases on GitHub are not reviewed or approved by Ratta. You install them
  at your own risk. Each release is tested to keep your data safe.
- **Remove Kept's data** in Settings → Data: shows everything Kept has put on the device - settings,
  the Gmail app password and calendar link, caches, lasso mark pictures, logs, the demo space, old
  gtdpara folders - and removes what you check. Your data files and saved profiles are offered too,
  unchecked. Notes are never touched. Afterwards Start fresh opens the setup assistant, or Close Kept
  before you uninstall: uninstalling alone keeps the settings and passwords on the device.
- **Simulate screen** in Settings → Advanced (shown while Debug logging is on): draws Kept at the size of a
  Nomad, to see whether anything is cut off.
- **Check screen and pages** in Settings → Advanced (shown while Debug logging is on): the screen
  size, the page size of the note Kept was opened from, and a horizontal test note in
  `EXPORT/kept-gtd/debug` - for bug reports about other devices and landscape.
- **Contexts: any tag, and whole loop and thread types**: Settings → Contexts → Tags has a **New tag**
  field for a tag no todo carries yet (`shopping`, also a nested one like `garden/beds`), and one chip per
  loop and thread type - **All #workshop loops**, **All #sparring threads** - that brings all of them.

### Changed
- **Contexts read as Show and Except**, with one sentence on top of the editor and in the list of
  contexts: "Show Work, plus #computer everywhere except #wifi". Show names where (areas, projects) and
  what (tags); a todo shows when it fits either. **Only inside the selected areas and projects** makes it
  fit both: "Show #computer in Work". Except always wins.
- **The contexts editor** has three tabs - General (name, meetings outside, given time), Show and Except -
  under a header with the name, Save and Delete, the sentence and how many next todos it shows. Save is
  active once something changed. Chips that don't fit page with ‹ › instead of being cut off, also on a
  Nomad or a turned device.
- **The Weekly Review looks at everything**, also while a context is active: contexts are for doing the
  work. The overview offers **Review only in Home** (and then **Review everything**); narrowed, step
  titles end "· in Home". Leaving Review goes back to everything. The Tend line on Week and Month opens
  Review already narrowed to the active context.
- **Creating a note from a PDF or EPUB**: the Supernote doesn't let plugins create notes when they were opened
  from a document. Kept no longer asks first and then fails with the device's message; it says right away:
  "Supernote doesn't let plugins create notes when opened from a PDF or EPUB. Open Kept from a note to
  create this one." Adding a page to a note that exists is still tried.
- **Note pages of any size**: pieces of a note setup are placed on the real size of the page - on a Manta's
  bigger pages they keep their place relative to the page; on a horizontal page a piece that would land
  below the page is left out and the status line says so. Text notes (the Gmail email note) fit the page too.
- **Smaller and turned screens**: the tab bar and the small tab rows wrap onto a second line instead of
  running past the edge; Quick Add always keeps its + Add button in view; the Week grid shows fewer rows a
  day where the screen is shorter (a turned A5 X), with ‹ › for the rest; the folder fields on Settings →
  Data scroll where they don't fit. On the A5 X upright everything looks as before.
- **More room for content**: the tab bar, the status line and the space above each screen are slimmer on
  every device. Week and Month show their period in the tab row ("‹ Week 44 · 26 ›", "‹ Oct 26 ›"), with
  **Now** to go back; Month no longer counts its highlights there.
- **Turned screens and Nomad**: Month shows its days in two halves where they don't fit (a turned A5 X shows
  every day, a turned Nomad always two halves), opening on the half with today; the help's page list pages; Settings → Features and Advanced scroll where they don't fit. On
  the marks screen, Link to source page, Open page, Discard… and Close moved under the list of marks; on a
  short screen the picture is lower and the tags start with eight and More….
- **The project and area page is leaner on every device**: no Given time line (Week and Month still
  show given time), no "Scope" and no "Files" label, Archive… / Close out… next to the status
  buttons, the marks card on one line, and **hide done** / **show 2 done** next to the Todos heading
  (on the Inbox next to Tasks). On a turned device or a Nomad, Todos are the first tab of
  Todos | Schedule | Google, and each counterpart on the Threads tab is one line.
- Buttons in the status line always fit inside it.
- **What's new** in Settings → About shows the last three versions; the earlier ones are in CHANGELOG.md on GitHub.
- **Settings has six tabs** instead of eight. **Data** holds your folders on the left and, on the
  right, Run setup assistant and the profiles - setting up in one place. The Google Calendar link and
  the Gmail account moved onto **Features**, next to their switches, each with its own Save. Debug
  logging and Export debug bundle moved to **Advanced** under "Reporting a problem"; About invites you
  to report problems and ideas.
- While a folder field has unsaved changes, Run setup assistant and Switch (profiles) wait until you
  save or reset it, so the change can't be lost.

### Fixed
- A context that names only tags (an "Errands" with `#errand` and `#shopping`) no longer leaves Projects
  and Areas empty: they list every project and area holding an open todo or an upcoming meeting it shows.
- The profile list redraws once it has found the profile files, so it is no longer left half drawn
  on e-ink.

### Removed
- **Daily's tag filter** (the "#" row): a context does the same for every tab, and
  a meeting's context panel shows what belongs to it. Tags in Daily's rows are plain text; nested tags
  still open their thread overview.
- **Touch test** and **Check device files** in Settings → Advanced: both diagnostics have done their
  job. Touch logs already written stay in `EXPORT/kept-gtd/debug` until you delete them.

## [0.23.0] — 2026-10-29

### New
- **Check device files** in Settings → Advanced (shown while Debug logging is on): lists the device's
  top folders, the SD card and the file Kept was opened from, with buttons to open sample files - for
  bug reports about files outside `Note`.
- **Help pages link to each other**: tap a link (bold and underlined) to open that page, at the heading
  it names; **‹ Back** in the help's header walks back through the pages you came from. Terms the help
  explains are in italics, buttons and labels stay bold.
- **Link files from anywhere**: the Files pane has a **Device** tab with the Supernote's folders next to
  `Note` (`Document`, `EXPORT`, `INBOX`, `MyStyle`, `SCREENSHOT`, `Download`) and the SD card when one is
  in - link a PDF from `Document` to a todo or meeting.
- **This file**: opened from a note or a document, the Files pane offers **This file · p. 12** and
  **This file** at the top while you link a file, and Quick Add shows a line to link it to every new
  todo or meeting - on by default for a PDF or EPUB, off for a note.
- **Setup assistant**: on the first start after installing, four short steps - your folders (existing
  ones like `Projects` or `1 Projects` are suggested, nothing is moved), where notes go, Simple or
  Everything, and the demo space. Finish shows which folders it creates, creates only those and opens
  the Projects tab. Any time later: **Run setup assistant** in Settings → Folders.

### Changed
- **Getting started** is a short walk through Kept for simple needs - your folders, projects and
  areas, todos, meetings, notes, capture, the weekly review - each step linking to its page. "The
  tabs at a glance" and "Opening Kept GTD from a note" moved to the help's Overview. Every help page
  uses examples from the demo space and links the terms it builds on.
- **Help links everywhere**: every screen, panel, step and setting a help page names links to the
  section that explains it, Getting started links every step to its details, and the Overview's tab
  list links each tab. A new Overview section explains the status line.
- The demo space's sparring partner is now **Jordan** (`#sparring/jordan`), with a promise
  `#owe/jordan` to show I owe outside a meeting.

### Upgrade notes
- Help pages link to each other; the demo's sparring partner is now Jordan - recreate the demo space
  to see it (delete `Note/kept-gtd-demo`, then **Create demo space** in Settings → Advanced).
- One new setting, the setup assistant's state, saved per profile. An existing install keeps it
  "done" and never sees the assistant by itself (Run setup assistant in Settings → Folders starts it);
  only a fresh install starts with it. Going back to 0.22 ignores it.
- No change to your project, area or Inbox files: a linked file outside `Note` is written with its
  full path, `+[[/storage/emulated/0/Document/Book.pdf#page=12]]`, as lasso links from a PDF already are.

## [0.22.0] — 2026-10-29

### New
- **Contexts**: Work, Home, Café - set them up in **Settings → Contexts** (areas, projects and tags
  the context shows or hides; usually just a few areas) and switch there: the chip in the tab bar names
  the active context and opens Settings → Contexts, where ○ makes another one active. A context filters Daily, Week,
  Month, Projects, Areas and the Weekly Review; the Inbox always shows, meetings outside it are
  dimmed, never hidden. Every filtered tab ends with "Hidden by Work: 9 todos · Show", with "3 due!"
  when hidden todos are due today or earlier. The Review's overview adds "+2 in other contexts"; Reviewed counts for every context.
  Quick Add says when a new todo lands outside the context: "Saved to Atruvia · hidden by Home".
- **Focus blocks**: time for yourself with a loop, thread, project or area. Switch on **F** next to
  **M** in Quick Add's Meeting form (or on a meeting's card); the line gets the tag `#focusblock`,
  so it stays an ordinary meeting in your files. Focus blocks show a filled **F** wherever meetings
  show (on Month only when also marked **M**, then with their name), have no prep/review and no Reflection page, and never appear in "Meetings to close out".
  Their note follows a Note setup that matches their tags; otherwise the card opens the owner's home
  notebook instead of creating a note.
- **The context panel**: tap a meeting or focus block on Daily, Week or Month and its card shows with
  everything around it below: **I owe**, **Next**, **Waiting for** and **Agreed last time** (a
  thread) or **From its meetings** (a loop). A plain meeting shows what is linked to it, or its
  project's or area's next todos ("Nothing linked to this meeting yet"). **+ Quick Add to meeting**
  (**+ Quick Add to block**) adds to it on the Todo tab, the button naming where ("+ Add to Coaching"):
  before it starts the todo gets the thread's or loop's tag, during and after it also records the
  meeting, as in Engage. The panel lists **Planned** todos and Waiting for todos dated later too - what
  Daily leaves out - for the session's full context. Todos in the panel open their card and edit form
  like anywhere else; **✕ Close** next to **Overview ›** closes the meeting.
- **Given time** on Week and Month: the areas (with their projects) and projects that got time in the
  week or month, from meetings and focus blocks (an all-day event counts as "1 day"), with blocks,
  meetings, todos done and the next todo; then **Loops and counterparts** - a counterpart sums all its
  threads (value: retro/value, review/value, replenishment/value) - from 1 h a week / 2 h a
  month (a threshold each context can change in Settings → Contexts, Everything's too); **Worked on**
  lists areas and projects with todos done but nothing scheduled. **Tend: 3 counterparts · 2 loops quiet ›**
  counts the threads and loops that need tending and opens the Review's Tending threads.
- A project's or area's page shows **Given time · this week 3 h · this month 11 h**.
- Review: **Tending threads** lists new counterparts and the active ones that need tending - nothing
  planned in the next 14 days and no next or I-owe todo; **Open loops** lists the loops with no next
  action and nothing planned, or past their main date. Both mark "nothing planned"; **Open loops** has
  **+ F block**, which fills Quick Add's Meeting tab with the loop and F on.
- **Settings → Features**: switch **Project close-out** on or off. Off, a Done project is archived
  directly from its page and from the Weekly Review, without the checklist and the PDF.

### Changed
- The kind of a project, area, loop, thread or counterpart is a small capitals badge right of its name
  (AREA, THREAD, …): in Given time, the context panel's header, Engage's header and a project's or
  area's page.
- On a meeting's or todo's card above Quick Add, a tap on the title opens the edit form, like **Edit**.
- The demo space is now marked by a boxed **D** and an inverted (black) tab bar. It has two contexts, **Work** and
  **Home**, and three focus blocks, and no longer sets focus or goals.
- "Using Kept GTD with Obsidian" is now part of the help page "Your files, folders and Obsidian".
- **Week**: tapping a meeting in the grid shows its card and context panel with "‹ Back to Week 42 ·
  Thu 15.10. · 2 meetings ›" instead of opening its day; tapping the day's header still opens the
  day. **Month**: a meeting in the day panel opens the same way, with "‹ Back to October".
- Lists that hold meetings and focus blocks are called **Schedule**: Week's left tab, the day
  panel's tab, a project's or area's page and the Inbox. A day's line counts both: "Wed 14.10. ·
  2 meetings · 1 focus".
- The **Experimental** switches (Google Calendar, Gmail, Notebook contents) moved from Settings →
  Advanced to the new Settings → Features.
- Daily opens a little faster the first time.
- Week and Month no longer show the weekly and monthly focus panels and goals; Given time takes their
  place. A project's or area's page shows Given time instead of its focus switches. The Review's
  **Week ahead** shows only the schedule.

### Removed
- **Focus** (daily, weekly and monthly), **weekly and monthly goals** and **focus mode** are retired.
  **Daily** now shows every `#next` todo of the current context, plus what is due; its left column is
  the day's schedule. The Projects and Areas tabs no longer mark focused items with ★, and pickers
  list them in folder order.
- A `#now` left from focus mode now reads as `#next` (its text stays); the card's **Now** and the
  double tap on `#next` are gone.
- Review: the steps **Unfocused next items** and **Focus reset** are gone, and so is the close-out
  checklist's goals line. **Settings → Focus** is gone. The Home page's **Latest goals** piece is no
  longer offered (a placed one prints nothing).
- **Engage**: on a note without an owner it offers **Today's schedule** - the owners of today's
  remaining meetings and focus blocks - instead of today's focus; **Today's schedule ›** replaces
  "Select next focus ›".

### Upgrade notes
- New settings for contexts (stored per profile). After the update the context is **Everything**, so
  every tab shows what it showed before.
- Google Calendar, Gmail and Notebook contents keep their setting and are now in Settings → Features.
  Project close-out is on, as before.
- Focus, weekly/monthly goals and focus mode are retired. Your files keep them; nothing was deleted.
  Daily now shows all next todos of the current context - set up contexts in Settings → Contexts. New:
  focus blocks (F) and the context panel when you tap a meeting. The first start says once: "Focus is
  retired. Contexts decide what Daily shows: Settings → Contexts."
- Going back to 0.21.1 is safe: the focus marks, goals, `#now` and the focus settings are still in your
  files and settings, and 0.21.1 finds them again.

## [0.21.1] — 2026-10-26

### Fixed
- Opening a Project or Area page is much faster: the page is built once instead of several times, and no
  longer re-reads the settings for every part of it.

## [0.21.0] — 2026-10-26

### New
- **Agreements**: keep what you settled with someone - "Feedback only in our 1:1s" - next to the
  thread, loop, project or area it belongs to. Add one on Quick Add's new **Agreement** tab in a
  thread or loop overview or on a project's or area's page, optionally **valid till** a date
  (+1 m, +3 m, end of year). Its card offers **Edit**, **Change** (the old one is ended, the new
  one added) and **End**; nothing is ever deleted. Overviews list them in **Ahead**, count the
  ended ones in **Looking back** and show the **Agreements made** in a past meeting; a page lists
  its own under **◇ Agreements n ›**. See the help page "Agreements".
- **Engage in the moment**: on a meeting's page Engage shows the meeting with a switch
  **Before · During · After**, chosen by the time and changeable with a tap (kept while Kept GTD
  runs). Under it a row offers what fits: **Mark prepped** and **Note from last meeting ›** before,
  **+ Next sparring** when no next meeting is planned, **Reflect ›** and **Mark reviewed** after.
  During and after the meeting, todos and agreements added in Engage record the meeting. New tabs
  **Waiting** (what you wait for, with where it was agreed and **Done**) and **Agreements**
  (Change, End). A loop shows since when it runs, its open todos and its next meeting.
- **Agreements from the lasso and from marks**: on a page that belongs to someone, the capture panel
  has a third kind, **Agreement**, with **For** chips (the page meeting's thread or loop first, then
  the note's project or area). On a meeting's page it records the meeting.
- **Weekly Review step "Agreements"**: agreements past their date, with someone set inactive, of a
  closed loop, or in a project that is done or on hold - **Keep** with a new date, **Change** or
  **End**. Shown only when there is one. Setting someone inactive also goes through their
  agreements (**Keep**, **End**, **End all**); a project's close-out warns about active agreements
  with **End all**; "Since last time" lists the agreements made in the previous meeting.

### Changed
- The project now lives at github.com/tilmanbergt/kept-gtd. Old gtdpara links lead there too.
- Engage: the **Agreed** tab is now **From Thread** (**From Loop**, **From meetings** for a project
  or area): what came out of the owner's meetings, newest meeting first, with the todos done since
  struck through. "Also here" counts only Someday and Maybe.
- Engage: "Reflect on this meeting ›" is now **Reflect ›** in the row under the meeting line.
  "Next here" is hidden while it names the meeting whose page you are on.
- Engage's Now box offers **w/f Mieke** (Waiting For on the thread's counterpart), **Do someday**
  and **Remove #next**; the meeting the todo was agreed in opens that meeting's note. The owner's tag
  that Quick Add adds now shows in its grey line and can be dropped for one entry.

- **Engage follows the page's section**: in a notebook several things share, a page you write by hand
  belongs to the nearest page before it with a heading or a page Kept made. Follow-up pages of a
  meeting's page show its meeting line and **From** tab; follow-up pages of a todo's page make it the
  one you are working on; your own heading starts a section of the notebook's owner. A home notebook
  belongs to its project or area even when a loop's note has the same name. A line under Engage's
  header names the section ("Section: Training plan · from p. 7"). See "Which owner a page belongs
  to" on the help page "Engage".
- **Capture follows the page's section too**: a todo or agreement you lasso or mark on a page after a
  meeting's page records that meeting ("↳ from …", ✕ drops it), until your own heading. An
  agreement's **For** chips put the thread or loop of the todo's or loop's page first.
- The demo space has a fifth area, **Sport**, whose loop `#race/marathon` shares its home notebook, to
  try the sections in Engage.

### Fixed
- Project and Area pages with many meetings and threads open much faster: the Threads tab no longer
  compares every meeting again for every person. Review's "Tending threads", the counterpart filter
  and Engage profit too.
- With Debug logging on, Kept GTD no longer writes to its log file every few seconds while idle.

### Upgrade notes
- The first time you add an agreement to a Project or Area, its file gets a new `## Agreements`
  section of plain bullets. Older versions of Kept GTD keep that section as it is.

## [0.20.0] — 2026-10-24

### Changed
- **gtdpara is now Kept GTD** – for those who write, where they write. New name in the sidebar
  and the plugin list, new icons for the plugin, **Engage** and **Mark for later**, and the
  wordmark on Settings → About.

### Upgrade notes
- Install Kept GTD over your current version. Your settings, notes and PARA folders stay as they
  are.
- Debug files and the demo space now live in `EXPORT/kept-gtd` and `Note/kept-gtd-demo`. Your
  saved profiles are copied there once, on the first start; the status line says how many.
  Afterwards you can delete `EXPORT/gtdpara` and `Note/gtdpara-demo`.
- If the demo space is on while you upgrade, switch to your own profile and back.

## [0.19.0] — 2026-10-24

### New
- **Reflection page for meetings**: once a meeting is over, **Reflect** adds one page to its note
  for reflecting in your own handwriting - after the meeting's page and the pages you added to
  it, filled from the setup's Reflection page. It asks once; afterwards it opens the page.
  It never ticks the meeting reviewed. Reach it from the meeting's card, the Review step
  **Meetings to close out**, a past meeting in a thread or loop overview, and Engage on the
  meeting's page ("Reflect on this meeting ›"). On the reflection page, Engage and lasso capture
  treat it as the meeting's page. See the help page "Meetings".
- **Reflection page in Note setups**: Thread and Loop setups and the Default have a new page row,
  **Reflection page**. It starts with Date & title; add your guiding questions as your own texts.
  See the help page "Note setups".
- **Meeting card**: tapping a meeting in a list with Quick Add (Daily, Week and Month day
  panels, a project's or area's Meetings, the Inbox, the Review's Inbox step, a thread or loop
  overview's Ahead) shows its card in Quick Add's place: the prep or review tick, **M**, its
  note, **Reflect** once it is over, its linked file (open, unlink) or linking one, where it
  lives (open, move), **New from this** and **Cancel meeting**. **Edit** - or a second tap on
  the row - opens the edit form; **Save** returns to the card, ✕ brings back Quick Add with your
  draft. See the help page "Meetings".
- **Todo card**: tapping a todo (Daily, a project's or area's Todos, the Inbox, the Review's
  Inbox step, the thread and loop overviews) shows its card the same way: its state (due,
  waiting, someday, done), the meeting it was agreed in (opens that thread), done, the flow chips
  and **Now**, all acting at once, its note, where it lives (open, move), its linked file or
  linking one, and delete. **Edit** or a second tap opens the edit form. See the help page
  "Quick Add and capture".
- **Touch test** in Settings → Advanced, to diagnose taps that don't register: tap sample rows
  with finger or pen and see where each tap landed and whether it worked. **Save log** writes the
  result to `EXPORT/gtdpara/debug` for a bug report.

### Changed
- **Quick Add keeps one height**: the box has four rows and stays the same height whatever it
  shows, so the lists below it no longer move. **+ Add** and, while editing, **Cancel** and
  **Save** moved to the top row; recently used tags fill the third and fourth row, with **‹ ›**
  at the end of the fourth; the grey "↳ from …" line takes the fourth row. The edit form holds
  the fields only: delete, **Refile**, unlinking a file and **New from this** are on the item's
  card. See the help page "Quick Add and capture".
- **Save to <Name>**: with a project's or area's abbreviation tag in the text, **Save** saves
  the edit and moves the item there in one step (it replaces **File: <Name>**).
- **Hide the editing strips**: the All/Copy/Cut/Paste and date strips that hover over Quick Add's
  tabs while you write end in a **✕** that puts them away until you tap into a field again, so
  **Todo** and **Meeting** stay reachable. See the help page "Quick Add and capture".
- **Meeting and todo rows are easier to tap**: a tap anywhere in a row's height selects it, not
  only on the text line - one-line meeting rows (Daily, the Inbox) ignored most taps before.
- **The next item keeps the abbreviation tag**: after **+ Add to <Name>**, the field starts with
  that tag again, so a run of items for one project needs it once.
- **A quieter meeting row**: the prep/review mark on a row only shows the state - tapping it
  selects the meeting, the tick is on its card. The **+clip** moved to the card; the clip shows
  only when a file is linked. The **M** box left the Week and Month day panels: switch a monthly
  highlight on the card (2-line rows still show the M).

### Fixed
- **A meeting's prep or review tick is no longer lost when you save an edit**: Quick Add's edit
  form shows the title without `#prepped` and `#reviewed`, and **Save** keeps the tick the
  meeting has, also one you set while the edit was open.

### Upgrade notes
- **Note setups**: the Default gets a **Reflection page** (Date & title as a heading) the first
  time this version starts. Your setups keep their pages; the ones without an own Reflection page
  use the Default's.

## [0.18.3] — 2026-10-21

### Fixed
- **Project files saved on Windows show their todos again**: a file saved with Windows line
  endings (Notepad, some sync tools) looked empty in gtdpara. It is read as usual now; the next
  save writes it with plain line endings.
- **An interrupted close-out can be finished**: if gtdpara was stopped during **Archive now**
  after the PDF was moved, the checklist said the name was taken at the target and archiving
  stayed blocked. **Archive now** now finishes the remaining steps.
- **Integrity Check**: it now lists todos and meetings whose note is missing, and names where a
  note with that name is - for example after a move that was stopped halfway. Its message about
  an interrupted close-out says exactly what is left to do.

## [0.18.2] — 2026-10-20

### Fixed
- **Saving is safe if the Supernote switches off or gtdpara is closed mid-save**: a project's,
  area's or the Inbox's file is now either the old or the new version, never half written.
- **Changes made outside gtdpara are kept**: if you edit a project's file on your computer or in
  Obsidian while gtdpara is open, saving in gtdpara no longer overwrites that edit. When the edit
  was in another part of the file (say the Scope, while you add a todo), both are kept. When it
  was in the same list, gtdpara asks which version wins: **Use mine** or **Use the file**. See
  "Editing by hand" on the help page "Your files and folders".
- **Settings that can't be read are never overwritten with defaults**: gtdpara then runs on
  default settings, says so, and saves no settings until you choose **Start over**. See
  "Troubleshooting".
- Errors shown in the status line are now in the log, so a debug bundle shows them too.
- **Quick Add on a project's or area's page keeps what you typed when adding fails**, and no longer
  also says "Added todo" in that case.

## [0.18.1] — 2026-10-20

### Fixed
- **Todos and meetings with long titles get their note page again**: a Supernote keyword can
  have at most 43 characters, and a longer title made creating the page fail - leaving an
  empty page without a keyword in the notebook. Now the page's keyword is shortened: tags are
  left out (they are keywords of their own), and if needed the title is cut with "…". The page
  is found again every time. If you hit the error before, delete that empty page by hand. See
  "Finding notes again" on the help page "Note setups".
- Editing a todo's or meeting's title can no longer leave its notebook page without a keyword.

## [0.18.0] — 2026-10-19

### New
- **Engage: Agreed tab**: on a meeting's note, Engage opens on **Agreed** with the todos agreed
  in that meeting - "Agreed in Sparring Mieke · Tue 14.10." - to make one #next, work on it, or
  tick off one you are waiting for. For a thread or a loop elsewhere, it shows what was agreed in
  its latest meeting.
- **Engage: "Also here"**: one short line names what the panel leaves out - "2 waiting · 1
  someday" - with **Overview ›** to the thread's or loop's overview or the project's page.
- **Engage: Next here and Today next**: the owner's next meeting under the header (a tap opens
  its note), and your next meeting today, quiet at the bottom, with "in 40 min" when it is less
  than three hours away.
- **Weekly Review: Someday / Maybe**: a new step after "Unfocused next items" with the Someday
  and Maybe todos of your active and paused projects and areas: **#next**, **To plan**, **Done**,
  **Cancel**. The "n someday ›" rows and Engage open it filtered to where you came from.
- **Thread overview: Quick Add adds the thread's tag** to new todos (the plain `#name` in "All
  name"), shown in the grey line with its own ✕.

### Changed
- **Engage holds what the overviews hold**: a thread's todos are the thread overview's - tagged,
  the plain `#name`, agreed in its meetings and `#owe/name`; a loop's include the todos agreed in
  its meetings. A todo's owner is its loop, else its thread (its tag, or the meeting it was agreed
  in), else its project or area.
- **Engage lists what you owe first** for threads and loops, in Next and Plan.
- **Someday and Maybe are only counted** in the thread and loop overviews ("1 someday ›") and in
  new "Since last time" pieces (I owe, Relevant); "Agreed last time" still lists them.
- **Loops**: a todo agreed during a loop meeting that is still running now counts for the loop.
- **Demo space**: a Coaching area with a sparring thread and a loop, to try Engage.

## [0.17.0] — 2026-10-18

### New
- **Home notebooks**: every project and area has one notebook to go to - the Default note
  setup's notebook made for it, for example "Garden renovation 2026.note" in its folder. A
  notebook icon on the Projects and Areas tabs, on Daily's focus rows, on the Week and Month
  focus cards and as **Notebook** at the top of a project's or area's page opens it on the page
  you last looked at, or - after asking - creates it. With `{year}` in the name and only last
  year's notebook there, it offers **Create 2027** or **Open 2026**. See "Home notebooks" on the help page
  "Projects and Areas".
- **Home page**: a new home notebook starts with a page showing the project's or area's name,
  its Scope and its latest monthly and weekly goal - also when a todo's or meeting's note creates
  it. Its layout is the Default's new **Home page** in Settings → Note setups.
- **Notebook tab** on a project's or area's page, between Threads/Loops and Files: the notebook
  with **Open**, a chip for every year, and **+ Create notebook** while there is none.
- **Engage**: in another note of a project or area, **Go to** with its notebook's name opens the
  home notebook.
- **Renamed folders**: when a project's or area's folder was renamed outside gtdpara, its page
  offers to rename this year's notebook too (**Rename** · **Not now**) and updates every link
  into it. The Integrity Check lists such folders.

### Changed
- **New installs and the demo space** put every note of a project or area into one notebook per
  year, its home notebook (Default note setup: One notebook, `{name} {year}`). Existing settings
  are not changed.

### Fixed
- **Engage: "Continue with …"** is offered once and sits at the bottom, above Open gtdpara and
  Close. If you close the panel without it, the next action Engage showed becomes the todo you
  are working on, so the old todo no longer comes back on every Engage.

### Experimental
- **Notebook contents**: the Notebook tab lists the notebook's headings in page order - pages
  gtdpara made by their todo or meeting, typed headings by their text, handwritten ones as
  "Handwritten heading"; a tap opens that page. Switch it off in Settings → Advanced.

### Upgrade notes
- gtdpara now notes each project's and area's name in its file (`name:` at the top), to notice
  renamed folders. It is written when a home notebook is created or opened from gtdpara.
- The Default note setup gets a **Home page** (Title, Scope, Latest goals). It is used only while
  the Default uses one notebook.

## [0.16.0] — 2026-10-17

### New
- **Engage**: a second sidebar button, **Engage**, opens a small panel over the note you work in.
  It shows the todo you are working on - with its due date or Waiting For, a large **✓** to tick it off, **Remove
  #next** or **Someday**, **Note ›** (or **+ Note**) and **File: name ›** - and the other next
  actions of its project, area, loop or thread on two tabs, **Next** and **Plan**: choose what to
  work on from Next, make a plan todo a next action with **#next**; a project's only `#next`
  stands on top by itself. **Undo** after every action; **Select next focus ›** moves on to
  another part of today's focus, only when you ask. Engage follows the note you are in: on a
  todo's note, its page in a loop note or in a shared notebook, that todo is the one you are
  working on; on any other note of a project, area, loop or thread, that one is shown, and
  **Continue with …** takes you back to the todo you were working on. See the help page "Engage".
- **Engage ›** at the top of a project's or area's page, a loop overview and a thread overview
  opens Engage for it.
- **After Done**: when you tick off the last `#next` of a project, area, loop or thread on Daily,
  the Current tab or an overview, the status line offers up to three todos of its plan to make
  the next one, or **Later**.

### Changed
- **A project's or area's todos** are grouped Next, Waiting For, **Plan** (todos without a flow
  state - planned, not yet next), Someday, Maybe. Untagged todos used to come last, as "Other".
  The Inbox keeps "Other" last: there they are not processed yet.
- **Stalled projects and neglected areas** (Weekly Review), and "no next action" on an area's
  Projects tab and on loops: a project needs a `#next` todo (or something you wait for) to count
  as moving - planned todos alone no longer do. The Review step lists the plan first, with
  **→ Next**.
- **Unfocused next items** (Weekly Review): **Remove #next** puts a todo back into the plan.
- **Week and Month focus cards** show how many todos are planned: "2 Next · 5 Plan · 1 meeting"
  (instead of the Someday count).

### Fixed
- **Related items on a note** listed every `#next` todo when the note's todo had `#next` (the
  same for `#now`, `#someday`, `#maybe` and Waiting For): only tags about what an item is about,
  like `#garden` or `#retro/alpha`, relate items now. A note that is still updated when it is
  opened shows the right list the next time you open it.

## [0.15.0] — 2026-10-16

### New
- **`{name}` and `{abbr}` in note names**: the name or abbreviation of the Project or Area the
  item belongs to, for notebooks and loop notes - `{abbr} {tag} {subtag} {year}` gives
  `LP sparring peter 2026`.

### Changed
- **Tag Rules are now Note setups** (Settings → **Note setups**): one setup per thing you keep
  notes about - your sparring sessions, a coaching client, a kind of workshop. A setup has its
  tags, a kind (**Thread** or **Loop**), where its notes go (**Own note per item** or **One
  notebook**, with a free **Folder** inside the Area or Project), **Prepare before** / **Review
  after**, and a **Meeting page** and **Todo page** (plus a **First page** for loops). Each page
  uses the **Default** layout or its own. See the help page "Note setups".
- **Shared means shared**: a setup with a notebook puts all its meetings *and* todos into that
  notebook.
- **The Default** is pinned at the top of the list: its pages, its tracking and, if you like, one
  notebook for every todo and meeting no setup covers.
- **Page layouts** have a page of their own: the page preview on the left, **Pieces**, **Add** and
  **Background** on the right - the preview stays visible while you add pieces or pick a
  background.
- **Tags** are picked from the tags you use (+ tag), types first; a tag belongs to one setup only,
  and saving a tag another setup has is refused with a message.
- **When several setups match** (a todo of a loop that also carries `#sparring/peter`), a meeting
  goes to the thread first and a todo to the loop first; the question before the note is created
  offers the other place as a second button (**In Sparring**). Your choice is kept, so it is
  asked once.
- The question before a note is created names the setup ("Sparring: new page in …").
- **One Files tab** on a Project or Area page: the left pane has three tabs - Threads, Loops (or
  Projects on an Area) and **Files**. Inside Files a second row picks the place: Project, Area
  and Resources. Linking, refiling and assigning an Area switch to the right place by themselves.
- **Pages in a notebook follow the timeline**: meetings by their date, todos by the day they were
  created - between the meetings around them instead of at the end. Pages you added after an
  item's page stay with that item; a loop's own page stays first.

- **Built for Supernote's plugin firmware** (A5 X / A6 X Chauvet 2.27.42, Manta / Nomad Chauvet
  3.30.45). Lasso recognition uses the page's real coordinates: handwriting is recognized
  anywhere on the page, also across its full width; the old position workaround is gone.
- **Mark for later is faster**, also as the first thing after the device or the plugin started:
  gtdpara reads the lasso first and starts nothing else until the mark is saved.

### Fixed
- Settings → About shows the version of the installed build (a beta of 0.15.0 showed 0.14.0).
- The first **Mark for later** after a start could lose the selection: no picture, no text, and
  the lasso stayed on the page.

### Removed
- Tag Rules for **Projects** and **Areas**: they never had an effect.
- The warning "gtdpara was updated, but the old version is still loaded" and its **Restart**
  button: the plugin firmware loads the new version cleanly.

### Upgrade notes
- **gtdpara 0.15.0 requires the plugin firmware**: A5 X / A6 X Chauvet 2.27.42 or later,
  Manta / Nomad Chauvet 3.30.45 or later. Update the Supernote first.
- Marks made with an older gtdpara and not processed yet are not recognized: their picture is
  shown, type the text from it.
- On the first start of 0.15.0 your Tag Rules become Note setups by themselves; a card above the
  list says what was merged and what changed for new notes (**OK** clears it). Rules that share a
  tag become one setup; their pieces, texts and backgrounds become the pages' own layouts, so
  notes look as before. Shared Default rules become the Default's notebook.
- **Every note you have stays where it is** and keeps opening; nothing is moved or renamed.
- In a setup with a notebook, todos (or meetings) that used to get a note of their own get pages
  in the notebook from now on.
- Your Tag Rules stay stored unchanged, so going back to 0.14 still works (changes made to Note
  setups don't reach 0.14). Profiles saved with 0.14 are converted when you switch to them.

## [0.14.0] — 2026-10-12

### New
- **Loops**: small projects inside an Area or Project, without a folder of their own - a workshop
  to prepare, a book to read, a trip, a purchase. A Tag Rule with the new context **Loop** makes
  its tag a kind of loop (`#workshop/<name>`); its pieces make the loop note's first page, and
  its **Loop note name** names the note, with the loop's main date in it. See the help page
  "Loops".
- **Starting a loop in Quick Add**: type only the loop's tag (`#workshop/teamoffsite`, a date
  for the main date if you like) and the button reads **+ Add loop**. Editing a todo down to a
  loop tag turns Save into **Make loop** (its due date, file and own note come along); taking
  `#someday`/`#maybe` off a bare loop tag, or filing one from the Inbox, starts the loop too.
- **Loops on the page**: an Area's Projects tab lists its loops under its Projects, a Project
  gets a **Loops** tab - each loop with its main date, next meeting and todo counts, loop tags in
  use without a loop yet under **New** (with **Track**), loop ideas and closed loops folded. The
  page's todos are grouped by loop, the loops first.
- **The loop overview**: tap a loop, or a loop tag in its Area or Project, to see its meetings and
  todos ahead and looking back, add to it in Quick Add, and edit it: **Edit** loads its tag, main
  date and file; renaming the loop or its note is asked in the status line first.
- **A file for a loop**: link a PDF, epub or any file to a loop with **+** and the clip on its row,
  or **Link file** in its overview - next to its note, which stays the place for your own notes.
- **The loop note**: one note per loop in its Area or Project folder, opened with 📓 on the loop
  row or **Note ›** in the overview; its first page comes from the Loop rule, and the loop's
  meetings and todos get their pages in it.
- **Closing loops**: **Close loop** (in the overview or the Weekly Review) asks Done or Dropped,
  and only while nothing of the loop is open - otherwise the status line says what is and offers
  **Show**. **Reopen** makes a closed loop active again.
- **Weekly Review: Open loops**: a new step after "Stalled projects" lists the loops per area and
  project and counts the ones without a next action or past their main date.
- Prep/review tracking of a meeting now applies when any matching meeting rule asks for it, not
  only the first.
- `{day}` for shared and loop note names. Without a date, date placeholders are left out with
  the `-`, `.` or `_` between them.

### Fixed
- Settings → Tag Rules: with more rules than fit on the screen, the last ones were hidden below
  it without a page arrow. Each rule now takes one fixed row (long names and tag lists are cut),
  and the list pages.

### Upgrade notes
- Area and Project files can get a `## Loops` section. Older versions keep it untouched.

## [0.13.0] — 2026-10-10

### New
- **Projects tab** on an area page, after Threads: the area's projects at a glance - active
  ones, then the ones on hold folded - each with its latest and next meeting, open todos, how
  many are `#next` (or `no next action`) and the oldest Waiting For. Tap one to open it.
- **Headings in notes.** A **Heading** switch on every text piece of a todo or meeting Tag Rule
  writes that piece as a Supernote heading, so it shows in the note's table of contents - on
  notes of their own and on every page of a shared note. Existing rules don't change until you
  switch it on.
- **Date & title** piece for meeting rules: `30.9.2026 · Retro demand retro/demand`, a heading
  from the start. New meeting rules start with Date & title, Time and Linked file; new todo
  rules with Title (as a heading) and Linked file.
- **Heading style** in Settings → Tag Rules: Black, Light grey, Dark grey (default) or Shadow.
- **Date keywords**: notes and pages of meetings get the meeting's date as a keyword
  (`2026-10-04`), todos their creation date. When a meeting moves, its keyword follows the next
  time you open the note.
- Pages in **shared notes** now also get the item's tags as keywords, like notes of their own.

### Changed
- An area page's Files tabs are now **Threads | Projects | Area Files | Resources**. The
  **Project Files** tab of an area is gone; its projects' folders show in the Projects tab while
  you link a file, and Browse while you refile.
- On a project page, tapping **Area: name** opens the area. To move the project to another
  area, tap **✕** and then **Assign to Area…** again.
- **Threads tab**: tapping a counterpart's name opens its overview. The new **Filter** pill on
  its row shows only its todos and meetings on the right (**Filter ✕** shows everything again).
  The **›** button is gone.
- The **Title** piece of a note writes tags as words without `#` (`Retro demand retro/demand`);
  gtdpara's own tags such as `#next` or `#wf/anna` are left out. Todo notes used to leave out
  every tag.

### Fixed
- Tapping a thread tag such as `#retro/alpha` in a meeting on a project or area page often
  seemed to do nothing. The screen is now redrawn when the overview opens.

## [0.12.0] — 2026-10-08

### New
- **Tending threads.** The people, teams and series behind nested tags such as `#retro/alpha`
  (counterparts) are now tended per area (with its projects) or per project without an area. A
  counterpart you use for the first time is **new**: you decide **Tend** or **Not**, nothing is
  decided for you. Counterparts used only with `#wf/name` or `#owe/name` are marked `w/f only`,
  `owe only` or `w/f · owe only`. The Inbox has none.
- **Threads tab** on the Current page, the first of the Files tabs and open when you open a
  project or area: new, active and inactive counterparts with their latest and next meeting and
  what you owe or wait for. Tap a counterpart to show only its todos and meetings (a todo agreed
  with one person but tagged for another shows under both); **▸** shows its threads with
  **+ next**; **›** opens its overview. Linking a file, refiling or assigning an area switches
  to the files and back to Threads when you are done.
- **Set inactive** first goes through the counterpart's open todos under I owe, Waiting for and
  Relevant: Done, Cancel or Keep each one. Inactive counterparts leave the Review and the tag
  suggestions in Quick Add; their overview keeps working. One that gets a new meeting comes back
  as `back in use`.
- **Review step "Tending threads"**, after "Meetings to close out": per area and project its
  counterparts, the new ones on top; on the right Quick Add with **+ Next retro**, Tend / Not or
  **Open overview ›** and **Set inactive**, and a short summary. The overview opens over the
  Review and **‹ Review** returns to the step.
- **Since last time**, a new piece for meeting Tag Rules: on the meeting's note, what was agreed
  in the thread's previous meeting, what you owe, wait for and should raise, and what got done
  since - each todo once, at most 6 lines per block.

### Changed
- The Current page's Files pane has no **Browse** tab any more. While you refile or assign an
  area, the **Project Files** tab shows Browse; while you link a file, **Other Projects/Areas ›**
  at the top of Project Files opens it. Open other projects and areas from the Projects and
  Areas tabs.
- The Review tab shows its ● mark until you have marked the new step **Reviewed** once.

### Upgrade notes
- `## Threads` is a new section in `area.txt`, and in `project.txt` of a project without an area,
  written the first time you tap Tend, Not or Set inactive: one line per counterpart,
  `- mieke: active`. Older versions keep the section as it is and ignore it. Nothing else in
  your files changes.

## [0.11.0] — 2026-10-08

### New
- **Threads.** Tap a nested tag such as `#retro/alpha` in any todo or meeting, or a `#w/f Name`
  label, to open its overview over the screen: next meetings, what you owe (agreed in its
  meetings), what you are waiting for, what is relevant (tagged with it), and every past meeting
  with what was agreed in it and how much of it is done. A "Since" row lists what you ticked
  since the latest meeting.
  A switch shows the whole counterpart (`All alpha`) instead of one thread; a `#w/f Name` label
  or an `#owe/name` tag opens the whole counterpart right away. The overview covers
  the project or area you tapped in, together with its area and that area's projects. **‹** with
  the tab's name, or any tab, closes it; the screen behind stays as it was.
- **+ Next retro** in the overview copies the thread's latest meeting to the next date, keeping
  the time between the last two meetings.
- Todos agreed in a meeting record it at the end of the line (`[meeting:: 2026-09-30 Retro
  alpha retro/alpha]`); no tag is added, so a todo agreed with one person can be tagged for
  another: from the overview's Quick Add, from the Review step **Meetings to close out**, and
  from a lasso capture or mark on a meeting's note page. A grey line in Quick Add
  (`↳ from Retro alpha · Wed 30.9.`) shows this before you save; ✕ drops it for that todo.
- `#owe/name` marks a promise made outside a meeting; it shows under **I owe** in that
  person's thread overview and combines with `#next`, `#someday` or a due date. `OWE` can't be
  an abbreviation.
- Tag Rules: the shared file name can contain `{tag}`, the rule tag the item matched, so one
  rule on `sparring` and `retro` names its files `sparring max 2026` and `retro alpha 2026`.
- New help pages **Threads** and **Using gtdpara with Obsidian**.

### Changed
- On Daily, a nested tag opens its thread overview instead of filtering the list; plain tags
  still filter.
- Tags in todo and meeting rows show as you typed them (upper and lower case kept); they were
  shown in lowercase where they could be tapped.

### Upgrade notes
- New todos agreed in a meeting end in a `[meeting:: …]` field, before `[created:: …]`. 0.10.0
  already reads and keeps this field, so going back loses nothing. Nothing in your files is
  converted.

## [0.10.0] — 2026-10-08

### Changed
- Todo lines use a plain syntax that Obsidian's Tasks and Dataview plugins understand: you type
  tags, gtdpara writes fields at the end of the line. A due date is written as
  `[due:: 2026-10-15]` instead of `#due:2026-10-15`.
- Waiting For is written as `#wf/lena`, or `#wf` without a name, instead of
  `#waiting-for:lena`. The label stays `#w/f Lena`. `WF` can't be used as an abbreviation.
- New todos record the day they were added (`[created:: …]`); checking a todo done records the
  day (`[completion:: …]`), unchecking removes it. Editing a todo keeps both dates.
- Fields you add yourself at the end of a todo line (for example `[priority:: high]`) are kept.
- The demo space uses the new syntax.

### Upgrade notes
- Your files stay `project.txt`, `area.txt` and `Inbox.txt`, and nothing is converted on its own.
  Older lines with `#due:…` or `#waiting-for:…` keep working as before; a line is rewritten in the
  new syntax only when gtdpara saves it after you edit that todo.
- Only new todos get a created date, and only todos checked from now on get a done date; gtdpara
  never makes up dates for existing todos.
- To see the fields in Obsidian's Tasks plugin, set its **Task Format** to **Dataview**. Edits
  made in Obsidian reach the Supernote only through the Supernote Cloud Sync plugin's Paired
  folder; see **Your files and folders** in the help.

## [0.9.0] — 2026-10-07

### Changed
- Review's Focus reset step shows a Week | Month switch with the same focus panel as the Week and Month tabs, instead of its own list.
- One date format everywhere: day and month without leading zeros (`6.10.`, `6.10.2027` for another
  year) and 24-hour times without a leading zero (`9:05`). Day headings read `Tue 6.10.`. This also
  applies to the date and time pieces written into new meeting notes; files keep `2026-10-06`.

### Removed
- The one-time move of the Inbox out of `Note` (from 0.1.0 to the Inbox folder under Areas).

### Fixed
- Integrity Check now also checks archived projects and areas in the Archive's year folders
  (where close-out puts them), including a close-out that was interrupted after the folder move.

### Upgrade notes
- **Upgrading straight from 0.1.0 is no longer supported.** Install any version from 0.2 to 0.8
  first (it moves the Inbox), or move `Inbox.txt` and its `Todos` and `Meetings` folders from
  `Note` into `Note/2 Areas/0 Inbox` yourself. **Run Integrity Check** points out anything left.
- Tag Rules are stored under a new name in the settings. This happens automatically on the first
  start; profile files saved by earlier versions still load.

## [0.8.0] — 2026-10-06

### New
- **Mark for later**: a second lasso button saves a selection in one tap, without opening gtdpara, and
  puts a small bookmark icon into the note. Process the marks later: a card **n marks to process** on
  the Inbox and Current tabs and in the Review's Inbox to zero opens them, with the picture of each
  mark and its recognized text. A saved mark's bookmark becomes a check mark. See the new help page
  *Lasso: capture and mark for later*.
- **Several todos from one lasso**: a list with boxes, dashes, dots or numbers becomes one todo per
  line, each row editable and removable; **✂ Split at cursor** splits by hand.
- Lasso capture uses the Quick Add chips (flow, tags, due date) and **File to** chips for the
  destination, with **Save & next**, **Save & view** and **Save & close**.
- The close-out checklist warns about open marks; archiving moves them to the Inbox.
- Integrity check: lasso marks whose note is gone.

### Changed
- A capture's **Link to this page** now becomes the item's linked file (the clip) and opens the note
  at that page; before, it was set as the item's own note.
- Lasso capture opens faster: recognition starts right away while the screen loads.

### Fixed
- The second lasso capture on a page often recognized nothing: handwriting low on the page was
  outside the area the recognizer looked at.

### Upgrade notes
- Project, area and Inbox files can get a new `## Marks` section with one line per open mark. Older
  versions keep it untouched.
- A linked file can end in `#page=3` (a link to a page from a lasso capture). Older versions can't
  open such a link; going back to an older version, remove the `#page=…` part by hand.

## [0.7.0] — 2026-10-05

### Changed
- **Waiting for todos show on Daily**, from every project, area and the Inbox, last in their group -
  until their date, if they have one: then they stay off Daily until that day.
- **Todos show text labels instead of small icons**: `#next`, `#now`, `#w/f Lena`, `#due 5.10.` (with
  `!` when overdue), always visible, no tapping to read them. Double-tap `#next` to mark a todo `#now`.
  A long title is shortened with … so the labels always fit.
- The **Projects** and **Areas** tabs show each abbreviation after the name, and their rows are a bit
  taller, so taps land on the right one.

### Fixed
- The **waiting for name** in a todo row could be cut off or drawn under the next row.

## [0.6.0] — 2026-10-04

### New
- The **Integrity Check** finds notes with old file names that break links in Obsidian (`#`, `[`, `]`,
  `^`) and offers **Fix file names**: one confirmation renames them all and updates their links.

### Changed
- **Opening gtdpara only reads the files that changed** since it last read them, for example in
  Obsidian or on your computer - faster, and screens no longer redraw when nothing changed.
  **Reload all files** still reads everything.
- The **Integrity Check** also reports a project close-out that was interrupted before the project was
  archived.

### Fixed
- **Moving a todo or meeting to another project, area or the Inbox moves its note with it** (after
  asking) - Refile, a project tag in Quick Add, Inbox filing and the close-out checklist. Before, the
  link pointed into the new folder where the note wasn't. A page in a shared note stays where it is
  and the item keeps its link to that page.
- **Reload all files** no longer throws away changes in Settings you haven't saved yet.

## [0.5.0] — 2026-10-03

### New
- A todo's or meeting's **own note gets its tags as keywords**, like a note from Quick Add, so the
  Supernote's keyword search finds it.

### Changed
- **🔄 has moved to Settings → Advanced → Reload all files.** It reads all projects, areas and the Inbox
  again, for every tab at once, instead of only the tab you are on.
- File names gtdpara creates no longer contain `#`, `[`, `]` or `^` (also for notes and attachments from
  Gmail), so links to them work in Obsidian. Existing files keep their names.
- A new project or area name can't contain `#`, `[`, `]`, `^` or the characters file names can't hold;
  the message names the character.

### Fixed
- Meeting lists with dates no longer cut the time short on days 10 to 31.
- The Review's **Week ahead** count matches the week the step shows, including multi-day meetings
  that started earlier and meetings in the Inbox.

### Upgrade notes
- A Tag Rule whose **Shared file name** contains `[`, `]` or `^` now makes a file name without them, so new
  pages go into a new file. Pages already in the old file stay there. Rename the old file or the rule's
  file name if you want them together.

## [0.4.0] — 2026-10-02

### New
- **Nested tags** like `#coaching/sabina`. A Tag Rule on `coaching` also applies to every
  `#coaching/...` tag.
- **Shared files split by tag and date.** The Tag Rule's "Shared file name" understands
  `{subtag}`, `{year}`, `{quarter}` and `{month}` - for example `Coaching {subtag} {year}` collects
  each client's sessions in their own file per year. Tap a placeholder to insert it.

### Changed
- **The note icon asks before creating a note.** The status line says which file or page will be
  created (and by which Tag Rule), so a misspelt tag can be fixed first. It also asks before
  recreating a deleted note or page, and before linking to a page that already exists.
- Once a page in a shared file exists, it stays in that file, even if the rule's file name is
  changed later.
- A deleted own note can be created again from the note icon, instead of showing an error.
- Removing a tag chip in Quick Add no longer cuts that tag out of a longer tag (`#team` out of
  `#team-jf`).

### Upgrade notes
- Text like `#foo/bar` used to carry the tag `foo` followed by plain text `/bar`; it now carries the
  nested tag `foo/bar`. Tag Rules on `foo` still apply. A Daily filter on `#foo` no longer shows
  these items - tap `#foo/bar` instead.

## [0.3.0] — 2026-10-01

### Changed
- **gtdpara now tells you about every change to your files.** Moves, overwrites and deletes are
  shown before they happen and confirmed afterwards. Archiving an area from the Weekly Review now
  asks first, like it does on the area's Current tab.
- **Deleting only after you confirm it.** When an area is archived into an Archive folder that
  already exists, the confirmation names the area's then-empty folder; it is deleted only if you
  also allow it in the Supernote's permission prompt. Otherwise it stays, and gtdpara says so.
- **Create again** in the close-out's PDF step asks before replacing the existing PDF.
- Temporary files of a close-out PDF are kept in gtdpara's private folder instead of a hidden
  folder in `Note`.
- Diagnostic notes about Supernote calls are no longer written as separate files to
  `EXPORT/gtdpara/debug`; they go into the log, which is written to a file only while
  **Debug logging** is on.
- Clearer permission prompts for Google Calendar and Gmail.

### Fixed
- A note created with Quick Add (and any file gtdpara creates or moves) now appears in the Files
  pane right away, without navigating away and back.
- A missing file-read permission now shows the Supernote's permission prompt when folders are
  first listed, instead of an unclear error.

### Upgrade notes
- gtdpara now declares the **Delete files** permission. It is only requested after you confirmed a
  delete; see Help → Troubleshooting → Permission prompts.
- Many small files named like `abc123-001-openPath-OK.txt` in `EXPORT/gtdpara/debug` come from
  earlier versions and can be deleted. So can a hidden `.gtdpara_tmp` folder in `Note`, if an
  earlier PDF export was interrupted.

## [0.2.0] — 2026-10-01

### Changed
- **The Inbox now has its own folder inside Areas** (`2 Areas/0 Inbox`), so your `Note` folder
  only holds the PARA folders. Everything about the Inbox works as before; it is not shown as an
  area. The folder name can be changed in **Settings → Folders** (renaming it there moves the
  folder).
- The Integrity Check also reports Inbox files left in `Note` by an unfinished move.

### Upgrade notes
- On the first start, gtdpara moves `Note/Inbox.txt` and the `Todos` and `Meetings` folders next to
  it into `Note/2 Areas/0 Inbox` once, and shows a short message. Links to notes in those folders
  are updated in the Inbox and in all active projects and areas (not in archived ones).
- If an area named `0 Inbox` already exists, or a file would be overwritten, nothing is moved and
  the Inbox keeps working from `Note`. Choose another Inbox folder name in Settings → Folders; the
  move is tried again.
- New setting **Inbox folder** (default `0 Inbox`); it switches with the profile.

## [0.1.0] — 2026-09-30

First public release.

### New
- **PARA folders as the source of truth.** Projects, Areas, Resources and Archive are plain
  folders in your Supernote `Note` directory. Each Project/Area keeps its todos and meetings in a
  human-readable plain-text file (`project.txt` / `area.txt`) you can open in any text editor.
- **Daily** view: today's and tomorrow's meetings, due/overdue and `#next` todos from your
  focused Projects/Areas, grouped by Project/Area; context-tag filter.
- **Focus mode** (`#now`): mark the few todos you are on the hook for right now and work only
  on those, with nothing else on screen.
- **Week** and **Month** tabs: meeting grid per day, weekly/monthly focus and goals, monthly
  meeting highlights.
- **Quick Add** everywhere: todos, meetings (with time and length) and standalone
  notes; tags, due dates, refile to another Project/Area, quick-file via Project/Area
  abbreviations (e.g. `#AT`).
- **Projects & Areas**: create, status (Active / On Hold, and Done for projects), archive, scope
  description, short abbreviation, optional Area assignment for Projects, linked files.
- **Project close-out**: a short wizard before archiving a project - checklist, where results go,
  an optional PDF of all its notes with a table of contents; "Quick archive" skips the PDF.
- **Inbox** and **lasso capture**: turn handwriting into a todo or meeting and file it.
- **Tags**: `#next`, waiting-for, someday/maybe, due dates, free context tags (people, topics).
- **Weekly Review** hub: Inbox to zero, stalled/neglected/on-hold projects, week ahead,
  meetings to close out, unfocused next actions; each step with its own count and last-reviewed date.
- **Note templates ("Tag Rules")**: new linked notes get a background and pre-filled content
  (title, date, related todos, static texts, linked file) based on context and tags.
- **Meeting prep/review tracking**: optional "prepare before" / "review after" marks per meeting.
- **Integrity check**: finds broken links, duplicate headings and similar file problems.
- **Settings → About**: version and build, device, and "What's new" (these release notes).
  After an update, a short notice points to it once.
- **Reporting problems**: "Debug logging" writes the plugin's log to a file, and "Export debug
  bundle" saves one text file (version, device, settings summary without names, recent log) to
  `EXPORT/gtdpara/debug` for attaching to a GitHub issue. Passwords, calendar links and
  e-mail addresses are removed from it.
- **Settings → Advanced**: Experimental switches plus the tools (Integrity Check, performance
  tracing, keep tabs in memory).
- **Profiles**: switch between complete configurations (folders, Tag Rules, review state,
  integrations), stored as files in `EXPORT/gtdpara/profiles` that you can copy and share.
  A marker in the tab bar shows when a profile other than Production is active.
- **Demo space**: one tap creates a small fictional setup in `Note/gtdpara-demo` with its own
  profile - for trying gtdpara out, testing, or reproducing a problem without your real data.
- **Help**: tap **?** in the tab bar for the user guide, starting at the page for the current
  tab; the screen behind stays as it was. The same pages are in `docs/user/` on GitHub.

### Experimental
Switch on in Settings → Advanced. They depend on outside services and may be slow or break:
- **Google Calendar**: shows your calendar via its private ICS link in Daily, Week, Month, Inbox,
  a project's or area's Current tab and the Review; copy events into meetings.
- **Gmail**: a Gmail inbox step in the Weekly Review (IMAP with an app password): create todos
  from emails, archive, save email text as a note.
