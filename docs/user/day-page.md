# Day page (experimental)

The day page is a handwritten page for one day in a note: today's meetings stand in their hours on the left, the lines on the right are for what you write. Kept GTD makes the page and keeps its printed part up to date; your own ink is never moved.

The day page is *experimental*: it is off until you switch it on in [Settings → Features](settings.md#features) under [Experimental](features.md#experimental). Switching it off hides the pill and its settings; your day notes and their pages stay as they are.

## The page

All pages of a year are in one note, `Days 2026.note`, in the folder `Note/Days` (you can choose another folder in [the settings](day-page.md#settings)). Each page carries the keyword `2026-12-15 day`, so Kept finds it by its date even when you move pages; a page you add by hand is not a day page. A new year starts a new note.

The page is drawn on the day template `day-page-a5x-v1.png` in `MyStyle/kept-gtd`:

- *Header*: the date and week at the top, and when Kept last refreshed the page ("Refreshed 9:05").
- *Hours* 7 to 20 on the left. Kept prints its own meetings of that day in their hours - not those from Google Calendar.
- *Printed todos* top right: up to five todos of [Daily](daily.md)'s Next, then "+ 3 more in Kept".
- *Writing lines* on the right, each with a small box at its left end.

## The Page pill

On [Daily](daily.md), the Today and Tomorrow tabs of the day panel have a pill left of the 1-line/2-line switch:

- **+ Page**: the day has no page yet. A tap creates it - and the year's note, the first time - with the header, the meetings and the printed todos on it. The status line says where. Pages stay in date order, whichever day you start first.
- **Page**: opens the day's page. Today's page is brought up to date first.
- **opening…** while either runs.

The Google tab has no pill.

Opened from a PDF or EPUB, Kept can't create notes (a limit of the Supernote): **+ Page** says so in the status line. Open Kept from a note to start the year's note; once it exists, pages can be added from anywhere.

## Back to the page

When you open Kept from the sidebar on a day page, Daily's pill turns into **‹ Page**, filled black: one tap takes you back to the page.

Each time Kept opens over today's page, it rewrites the header, the meetings and the printed todos, so a meeting you moved in Kept moves on the page too. Past pages stay as they were.

## Settings

While the Day page is on, [Settings → Features](settings.md#features) shows its settings on the right:

- **Folder of the yearly notes**: a folder inside `Note`, `Note/Days` unless you change it. **Save** stores it; existing notes don't move.
- **Replace handwriting with text**: when Kept puts typed text in place of a handwritten line - **On a dot**, **Immediately** or **When Kept opens**.
- **Todos printed on the page**: 0 to 5.
- **Colour feedback**: Kept shows the state of a line by the colour of its box. Off: Kept changes none of your strokes.
- **Redraw template**: draws the day template in `MyStyle/kept-gtd` again, for example after you deleted it.
