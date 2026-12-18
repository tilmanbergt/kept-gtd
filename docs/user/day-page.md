# Day page (experimental)

The day page is a handwritten page for one day in a note: today's meetings stand in their hours on the left, the lines on the right are for what you write. Kept GTD makes the page and keeps its printed part up to date; your own ink is never moved.

The day page is *experimental*: it is off until you switch it on in [Settings → Features](settings.md#features) under [Experimental](features.md#experimental). Its layouts and settings are then in [Settings → Note setups → Day page](day-page.md#settings). Switching it off hides the pill and its settings; your day notes and their pages stay as they are.

## The page

All pages of a year are in one note, `Days 2026.note`, in the folder `Note/Days` (you can choose another folder in [the settings](day-page.md#settings)). Each page carries the keyword `2026-12-15 day`, so Kept finds it by its date even when you move pages; a page you add by hand is not a day page. A new year starts a new note.

The page is drawn on a day template in `MyStyle/kept-gtd` (`day-page-a5x-….png`, one per [page layout](day-page.md#page-layouts); a page keeps the template it was made with):

- *Header*: the date in bold on the left, the week ("Week 51") in the middle, and when Kept last refreshed the page ("Refreshed 9:05") on the right.
- *Hours* on the left, 7 to 20 unless the page's layout shows others, with a light tick at each quarter hour and a dashed line at each half hour. Kept prints its own meetings of that day there [as bars](day-page.md#meetings-as-bars) - not those from Google Calendar.
- *Printed todos* top right: a few of [Daily](daily.md)'s todos, see [Printed todos](day-page.md#printed-todos).
- *Writing lines* on the right, each with a small box guide at its left end.

## Meetings as bars

Each meeting of the day is a black bar in the slots, from its start to its end, with a short tick at its start and its title beside it on one line - a title too long for the slot ends with "…". A meeting without an end gets an hour. Meetings that overlap stand side by side, each with its own bar.

A meeting you [write on the page](day-page.md#writing-a-meeting) looks the same once its handwriting is [replaced](day-page.md#replacing-the-handwriting).

## Printed todos

The page prints a few todos under the header, so the day starts with them in view:

- *From*: **Next** prints [Daily](daily.md)'s Next list (`#next` and those due today, tomorrow or earlier; never waiting, someday or done); **Due only** prints those due today or earlier; **Nothing** prints none.
- The context chosen on Daily at the time applies, with its Show and Except, as on Daily; with no context, every todo counts.
- Overdue and due today come first, then due tomorrow, then the rest in Daily's order. When more are there than fit, the last line says "+ 3 more in Kept".
- A todo you wrote on this very page isn't printed on it again.

Today's page prints them anew whenever Kept opens over it, so they follow what you did in Kept.

## The Page pill

On [Daily](daily.md), the Today and Tomorrow tabs of the day panel have a pill left of the 1-line/2-line switch:

- **+ Page**: the day has no page yet. A tap creates it - and the year's note, the first time - with the header, the meetings and the printed todos on it. The status line says where. Pages stay in date order, whichever day you start first.
- **Page**: opens the day's page. Today's page is brought up to date first.
- **opening…** while either runs.

The Google tab has no pill.

Opened from a PDF or EPUB, Kept can't create notes (a limit of the Supernote): **+ Page** says so in the status line. Open Kept from a note to start the year's note; once it exists, pages can be added from anywhere.

## Back to the page

When you open Kept from the sidebar on a day page, Daily's pill turns into **‹ Page**, filled black: one tap takes you back to the page.

Each time Kept opens over the day note, it catches up there:

- today's page gets its header, meetings and printed todos again, so a meeting you moved in Kept moves on the page too; past pages keep theirs;
- a line Kept couldn't read or file before (the reading failed, or Kept was stopped in between) is tried again;
- a box that couldn't change colour yet gets its colour, and with **When Kept opens** the filed lines are [replaced by text](day-page.md#replacing-the-handwriting);
- an edit you made in one of today's text boxes goes into its todo or meeting.

Opened from any other note, Kept changes nothing on the day note; its work waits for the next time.

## Writing a todo

Write the todo on one of the lines on the right, as you would anywhere. Then draw a small box in the margin at the left of that line: the box tells Kept to take the line. A line without a box stays a note and is never taken.

Kept reads the line in the background - the pen is never blocked - and files the todo as [Quick Add](quick-add.md) would:

- a tag with an [abbreviation](projects-and-areas.md#abbreviations) (`#GA`) files it to that Project or Area, and the abbreviation is left out of the todo;
- without one, it goes to the [Inbox](daily.md#the-inbox);
- other tags stay as written, also ones Kept doesn't know yet. Spaces after `#` are closed up, and the tag corrections you taught Kept in Quick Add are applied.

The todo remembers the day page as where it comes from: its card shows "↳ from 15.12. page" (see [the grey line](quick-add.md#the-grey-line-where-a-todo-comes-from)), and a tap on it opens that page.

To change a filed line, erase the box, change the writing and draw the box again: Kept reads the whole line again and changes the same todo instead of adding a second one. An abbreviation you add then moves the todo to that Project or Area.

Drawn the box before writing? A box on an empty line waits; once the line is written, a small dot inside the box takes it.

### A todo over several lines

A todo too long for one line can go on two or three lines: draw one tall box down the margin that clearly covers all of them - a rectangle about twice as high as wide for two lines. Kept reads the lines in order as one todo; a dot in the margin of any of its lines works. Its typed text box takes only the lines the typed text needs, so a line it no longer uses is free for a new todo. A box that only reaches a little into the next line takes its own line alone, and a line outside the box stays a note.

## Writing a meeting

Write the meeting's title in the hour on the left where it starts. Then draw a straight line down the narrow gutter beside the hours, from the start to the end. The line is the time: it is rounded to quarter hours, and Kept reads no digits. The meeting goes to the Inbox, or to the Project or Area its abbreviation names. A new gutter line beside an existing meeting changes that meeting.

## Colours of the box

Kept shows what happened by the colour of the box (or gutter line) you drew - your own stroke changes colour, nothing is added:

- *dark grey*: received, Kept is reading the line (a few seconds);
- *black*: read and filed - the todo or meeting is in Kept's files;
- *light grey*: Kept could read almost nothing (nothing, or under 3 characters for a line with more than 5 strokes). Nothing is filed and your writing stays. The line waits as a [mark](lasso.md#processing-marks) in [Daily](daily.md)'s Inbox tab: the marks screen shows your handwriting, you type what it says and save, and the box turns black (the next time Kept opens over the page, if it isn't open). **Discard** leaves the box light grey and your writing as a note. Or erase the box, write more clearly and draw it again: once that is read, the mark goes by itself. A day-page mark has no bookmark on the page.

With **Colour feedback** off in [the settings](day-page.md#settings), Kept changes none of your strokes; it still files what it reads.

## Replacing the handwriting

Once a line is filed, Kept can put typed text in its place: your handwriting of that line, the box or gutter line you drew and the dot go, and Kept's version takes their place - a todo as a text box written like the printed todos (`☐ Call Lena`, the `☐` where your box was; the todo stays open), a meeting as a bar with its title, like [a printed one](day-page.md#meetings-as-bars). When that happens is set under **Replace handwriting with text** in [the settings](day-page.md#settings):

- **On a dot** (the default): put a small dot inside the black box (for a meeting, at the lower end of its gutter line).
- **Immediately**: as soon as the line is filed.
- **When Kept opens**: the next time you open Kept from the day note.

A dot in a light-grey box does nothing; a line that wasn't read stays handwriting.

The text box is yours to correct: change its text in the note, then put a dot in the margin in front of it (for a meeting, at the lower end of its bar), and Kept changes the todo or meeting to match (an abbreviation you add moves it there). Without a dot, the edit is taken the next time Kept opens over the page. If the todo was changed in Kept as well since, Kept's version wins: the text box is written again and the status line says "1 edit on the page not taken: changed in Kept".

## Page layouts

A page layout says how a day's page looks: which hours it shows, how high the writing lines are, how many todos it prints and from where, the fonts, and which side stays free for the Supernote's toolbar. There is one layout, **Workday**, for every day until you add more - a lighter **Weekend** for Saturday and Sunday, say.

- Each weekday has one layout: the page of that day is made with it.
- A page keeps the layout it was made with. Change a layout and the pages already made stay as they are and are read as they were; only new pages get the change.
- **Toolbar, kept free**: the side where your toolbar sits (**Left**, **Right**, **Top**, **Bottom**) - Kept draws and prints nothing there, nor in the strip of the page bar. **None** uses the whole page.
- When the hours and lines don't fit the page (fewer than about 2 mm per quarter hour, or no room left for lines), **Save** says why and stores nothing.

## Settings

While the Day page is on, **Day page ›** stands at the top of [Settings → Note setups](note-setups.md). Nothing you change there is stored before **Save**; **Cancel** drops it.

On the left the page layouts, with **+ New layout**, and below them a preview of the selected layout with today's meetings and printed todos - it is drawn a moment after your last change.

On the right, **Layout**:

- **Name**, and the weekday chips **Mo** to **Su**: tap a day to give it this layout.
- **First hour**, **Last hour** (the hint says how many hours), **Todo line height** in mm (the hint says how many lines fit), **Printed todos** (0 to 10), **Todo font**, **Meeting font** - each with − and +.
- **From**: where the [printed todos](day-page.md#printed-todos) come from - **Next**, **Due only** or **Nothing**.
- **Toolbar, kept free**: see [Page layouts](day-page.md#page-layouts).
- **Copy** makes a copy of the layout to change; **Delete layout…** removes it after a question, its days go to the first layout. The last layout can't be deleted.

**For all day pages**:

- **Folder of the yearly notes**: a folder inside `Note`, `Note/Days` unless you change it. Existing notes don't move.
- **Replace handwriting with text**: when Kept puts typed text in place of a handwritten line - **On a dot**, **Immediately** or **When Kept opens**.
- **Colour feedback**: Kept shows the state of a line by [the colour of its box](day-page.md#colours-of-the-box). Off: Kept changes none of your strokes.
- **Templates**: how many day templates are in use and how many not, see below.

Settings → Features only shows the switch and where these settings are.

## Unused templates

Each layout you use makes its own template in `MyStyle/kept-gtd`, so after some changes older ones collect there. A template is *in use* while a day page of the last 14 days or one of your layouts has it.

**Remove unused…** (in **For all day pages**) asks first, naming how many templates and the folder, and then deletes only those - nothing else in `MyStyle`, and never your Days notes. Kept still reads the older pages as they were made. Whether such a page keeps its printed lines once its template is gone is up to the Supernote; your writing on it always stays.

[Remove Kept's data](settings.md#remove-kepts-data) lists the day templates and the capture record as their own kind.
