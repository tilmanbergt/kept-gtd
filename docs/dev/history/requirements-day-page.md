# Day page - requirements

Requirements agreed in chat (2026-12-15/16) for release 0.27.0. The solution is
`docs/dev/history/technical-design-day-page.md`; the screens are on the Design canvas "Kept day page".

## 1. Why

Kept has no single place where you see today's schedule and simply write todos by hand. Quick
Add's handwriting field blocks everything while it recognises. The day page moves capture onto a
real note page: you write with the native pen, Kept recognises in the background and files what
you marked, without ever blocking the pen.

## 2. Requirements

### 2.1 The page

- **R1 One page per day** in a yearly note (`Days 2026.note`, `Days 2027.note`, ...). The folder is
  set in Settings, default `Note/Days`.
- **R2 A page is found by its keyword** (`2026-12-15 day`), never by page number: pages move.
- **R3 A fixed background template** (PNG, rendered by the plugin into `MyStyle/kept-gtd/`) gives the
  page its structure. First version: A5X portrait only (1404 x 1872 px), hours 7-20 fixed.
- **R4 Layout:** header; left a schedule column with one slot per hour and a narrow gutter; right
  a small area for printed todos, then ruled lines to write on, with a box margin at the left of
  each line.
- **R5 Printed by Kept:** date, week and the time of the last refresh; today's meetings in Kept as
  boxes in their slots; a few todos in small type (Daily's filter, at most 5 lines, then
  "+ n more in Kept"). Most of the page stays free for writing.
- **R6 Created on demand:** "+ Page" on Daily appends the page (with the template), writes header,
  calendar and printed todos, adds the keyword and opens it. On 1 January a new yearly note starts.

### 2.2 Capturing a todo

- **R7 Write first, commit second:** you write the line, then draw a small box in the line's left
  margin. The box's pen-up is the commit. A line without a box stays a note and is never captured.
- **R8 Immediate feedback through the box's colour** (your own stroke is restyled, nothing is
  inserted):
  - dark grey: received, recognising;
  - black: recognised and filed;
  - light grey: almost nothing was read (empty, or under 3 characters while the row has more than 5
    strokes), so replacing the ink could lose something. Nothing is filed and the ink is never
    replaced; the row becomes a mark to process (R18). Or erase the box, fix the writing and draw
    the box again.
- **R9 Replacing the ink** with a typed text box (plus a tick in the box) happens according to a
  setting:
  - **on a dot in the box (default):** a small dot inside a black box confirms; the dot's pen-up
    triggers the replacement;
  - immediately after recognition;
  - only when Kept opens.
- **R9a The dot depends on the box:** in a black box with ink it replaces the ink (R9); in a box
  with Kept's tick (already written back) it re-reads that row's text box and writes the change to
  the item (R17). In a light-grey box it does nothing.
- **R10 Filing:** a tag in the line (`#AT`, `#1o1/Mieke`) files it as everywhere in Kept; no tag:
  Inbox. An unknown tag changes nothing: the line is filed and turns black like any other. Filing
  happens at recognition: the item is written to its `.txt` before the box turns black, so black
  means "in Kept's files". A todo records the day page as its source; a meeting records nothing.
- **R10a Tag normalisation as in normal input:** the recognised text goes through the same silent
  clean-up as Quick Add (`stripSpaceAfterHash`, the tag corrections learned in Quick Add). Writing
  help's suggestions, which need a tap, are not applied on the page.
- **R10b Re-commit:** a new box drawn in a row that already has an item (old box erased) recognises
  the whole row again and updates that item instead of creating a second one.

### 2.3 Capturing a meeting

- **R11 Position is the time:** write the title in the slot where it starts; Kept reads no digits.
- **R12 Commit with a gutter line:** a vertical line in the gutter from start to end, snapped to
  15 minutes. Its pen-up is the commit. No line, no meeting.
- **R13 Same feedback and replacement** as todos: the gutter line goes dark grey, black (or light
  grey when almost nothing was read); a dot at its lower end confirms the replacement of the title
  by a typed box with times, and after that re-reads the edited box (R9a). A new gutter line beside
  an existing meeting re-commits it (R10b).

### 2.4 Kept and the page

- **R14 Kept → page:** a "Page" pill (notebook icon, as a Project's home notebook pill) in Daily's
  day panel tab row (Today | Tomorrow | Google), left of the 1-line/2-line switch, no extra line on
  the screen. Tap opens the shown day's page; "+ Page" (icon with +) when it doesn't exist yet
  creates it. The Tomorrow tab's pill is tomorrow's page (plan by hand); the Google tab has none.
- **R14a Marks:** open day-page marks show in Daily's Inbox tab (the marks card), counted with the
  other marks; there is no separate counter next to the pill.
- **R15 Page → Kept:** opened from the sidebar on a day page, Kept shows Daily and the pill turns
  into "‹ Page", filled black: one tap back to the page.
- **R16 Refresh on every Kept open,** today's page only: header, calendar boxes and printed todos
  are rewritten; your ink is never moved; past pages stay as they were.
- **R17 Corrections on the page:** after editing a typed text box Kept wrote, a dot in its ticked
  box (or at the gutter line's end) updates the item at once; otherwise it is noticed the next time
  Kept opens. Either way only if the item wasn't changed in Kept since; else Kept's version wins,
  the next refresh rewrites the text box, and the status line says "1 edit on the page not taken:
  changed in Kept".
- **R18 Light-grey rows are marks.** One place to verify handwriting: such a row becomes an open
  mark (like Mark for later) in the Inbox's `## Marks`, with the row's strokes as its data, and
  shows wherever marks do (Daily's Inbox tab, "n marks to process" on Current and Review). The
  marks screen offers what it does today (type it, split lines, flow, due, tags, File to, Open
  page). Save files it and turns the box black, then the ink is replaced per the setting; Discard
  leaves the box light grey and the ink as a note. A successful re-commit (R10b) closes the row's
  mark by itself.
- **R18a No other list:** failed write-backs are retried silently on every Kept open (the status
  line speaks only when one keeps failing); edit conflicts follow R17.
- **R19 Never lose ink, never block the pen.** Recognition only reads; anything that inserts runs
  at a moment you chose (dot) or when Kept opens.

### 2.5 Out of scope (first version)

Ticking a printed todo to mark it done; erasing a committed line to delete its item; other devices
(Manta, Nomad) and landscape; other hour ranges; a user-editable template; capture on non-day notes;
Google events Kept hasn't copied.

## 3. What we know from Manuscript (device findings)

Source: Manuscript repo `docs/dev/supernote-host-facts.md` and its pen-up and ink-timing designs.

| Finding | Consequence for the day page |
|---|---|
| `event_pen_up` reaches the plugin with its view closed, one call per stroke, right after it: `numInPage`, `pageNum`, `type`, `thickness`, `recognizeResult` (rect), `stroke.penColor`. | Every commit can be detected at its pen-up. |
| Points read by uuid in 24-49 ms, in pen (EMR) coordinates; convert with `penCoordinates`. | Shape checks (box, line, dot) are cheap. |
| Timers stop while the view is closed (fire only when it opens). | No "wait for a pause"; everything is driven by pen-ups and chained calls on one host queue. |
| Erase, undo, redo and lasso moves send no pen-up; the lasso trail does (thickness 200). | Filter trails; deletions are only seen when Kept re-reads the page. |
| A uuid names a read, not a stroke; element numbers change on insert/save. | Identity = note + page + number + place (rect within 3 px). |
| Recognition while the user writes lost no stroke; a row takes around 5 s, depending on its strokes. | Background recognition is safe; dark grey shows it is running. |
| Changing elements and saving lost nothing; NOTE crashed once when strokes were modified while the user wrote. | Restyling the box is the low-risk feedback; watched in the device test, with a switch. |
| Inserting text boxes takes 1.9-2.7 s; strokes written during an insert and the save after it are dropped. Geometry inserts 0.6-1.1 s. | Inserts only on a dot (a pause you chose) or when Kept opens. |
| Without a save before an insert NOTE sometimes didn't draw the inserted elements. | Save, insert, save. |
| Plugin file writes hold up calls to NOTE (a 90 KB index 1-2 s, a small file 25-35 ms). | Write each item's small `.txt` change at once; keep only the capture record in memory. |
| `userData` survives saves and copies. | Kept's own elements are found by `userData`. |
