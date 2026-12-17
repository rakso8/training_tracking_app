# Changelog

What has changed in the app, newest first. Each entry lists the commit, so the details can be found on GitHub. The app updates on the phone the next time it opens with an internet connection.

## 2026-12-17 · Styrketräning and Kondition types

- **Changed:** Hantelträning is now called **Styrketräning** ("Styrka" in legends). All earlier days keep their type.
- **Changed:** the **Övningar** card only shows while Styrketräning is on, and its "Lägg till" only offers the strength exercises.
- **New:** while **Kondition** is on, a Kondition card offers **Cykel, Löpning, Simning and Hopprep**. Each one asks only for what fits it:
  - Cykel: time and average watts (Cykling is renamed Cykel; earlier rides show up here).
  - Löpning: distance (km) and time; the pace (min/km) is worked out for you.
  - Simning: distance in meters, and pool or lake.
  - Hopprep: sets of seconds, like Planka.
- **Changed:** turning a type off for a day hides its exercises but keeps them; they come back if you turn it on again. Hidden exercises don't count in Vecka, Månad, Framsteg or the Excel export.
- **New:** Framsteg shows personal bests for the new exercises. The best run is the fastest pace, and the best swim is the longest.
- **New:** the Excel export's Pass sheet has Km and Meter columns.
- **Fixed:** an exercise sheet reopened quickly, while still closing, could show the previous exercise's fields.
- **Data:** a database upgrade adds the new exercises on a phone that already has data. Days are not changed.

## 2026-12-15 · Stage 2: Månad, Framsteg, År and the PC version

Commit: see `git log` (the commit that adds this entry).

- **New: Månad.** Calendar with each day's state and the counts in the legend; sessions, average weight and change in the header, compared with the month before; weight chart with the 7-day average; exercise counts. Swipe or ‹ › between months. Tap a day to edit it.
- **New: Framsteg.** Latest weight, change since start and what is left to the goal. Weight chart (1, 3, 6 months or everything) with the goal line; sessions per week or month against the weekly target; personal bests per exercise with a chart and the last four sessions.
- **New: År.** Sessions, kg this year and days since start; sessions per month; a list of the months. ‹ › between years.
- **New: the PC version.** In a window 1024 px or wider: a sidebar instead of the tab bar and bigger multi-column layouts for Vecka, Månad, Framsteg and År. On a computer the app opens on Månad in view mode. The top bar shows how fresh the data is, **Uppdatera** to read in a newer backup, and the **Redigera** lock (with a prompt to read in the latest backup first when the data is more than a day old). After edits on the PC it says how many changes are not on the phone yet, with **Exportera**. A computer with no data shows a welcome screen instead of the install screen.
- **Changed: reading in a backup merges.** The days are compared one by one and the newer version of each day is kept, so changes on the phone and on the PC both survive. A preview shows what will happen first ("3 nya dagar, 5 uppdateras, inget tas bort"). **Ersätt all data…** is still there for restoring from scratch.
- **New: Excel export** of a month or a year, in Inställningar (Downloads on the PC, share sheet on the phone).
- **New:** weekly target and goal weight can be changed in Inställningar. A banner on Idag reminds you when the last backup is more than 30 days old.
- **Data:** every day, week note, setting and list now records when it last changed, and cleared days leave a hidden "deleted" marker. The backup format is version 2. Backups from Stage 1 still read in. The upgrade keeps all data on the phone (tested with Stage 1 data).

## 2026-12-15 · Stage 2 design approved

Spec and mockups only, no change to the app yet.

- `design/mockups-stage2.html`: the approved look for **Framsteg** and **År** on the phone, and for **Vecka, Månad, Framsteg and År** on the PC, plus the PC states: locked and unlocked top bar, the prompt when unlocking old data, editing a day, "ändringar finns inte på telefonen än" with Exportera, the welcome screen and the backup import preview. Light and dark, at 1440 and 1100 wide.
- Chosen: weight chart with daily dots and the 7-day average line, personal bests as one card where you pick the exercise, the year as bars per month, and the key numbers beside the title in the PC header.
- [SPEC.md](SPEC.md): new **Visual design → Stage 2** section describing these screens, and the **Delivery → Stage 2** list now includes the desktop work.

## 2026-12-15 · New app icon colors

- **Changed:** the app icon is a pale yellow dumbbell on dark grey, matching dark mode (was white on indigo). Only the icon changed.
- A phone that already has the app keeps the old icon until it is removed and added to the home screen again. Removing it deletes the app's data, so export a backup first.

## 2026-12-15 · Desktop version planned

Spec only, no change to the app yet.

- [SPEC.md](SPEC.md) has a new **Desktop version** section: how the app works on the PC, how data moves between the phone and the PC, and what changes in Stage 2 because of it.

## 2026-12-15 · Light/dark choice, grey dark mode

Commit `29a880d`

- **New:** Inställningar → Utseende with **Auto** (follows the phone), **Ljust** and **Mörkt**. Saved on the device, not in backups.
- **Changed:** dark mode uses neutral dark greys instead of navy blue. Color is kept only where it means something: session types, rest days and the accent.
- **Changed:** the ⋯ sheet on Idag is renamed from "Data och backup" to **Inställningar**.

## 2026-12-15 · Stage 1: first version live

Commit `19ba07d`. Published at https://rakso8.github.io/training_tracking_app/

- **Idag**: weight with − / + (0,1 kg steps, starts from the last weight) and a decimal keypad; Träning / Vila / Borta; Hantelträning and Kondition toggles; exercises with sets; day note; this month's weight curve faded behind the weight.
- **Logga set** sheet: pick an exercise, sets with steppers, band / variant option, "Förra gången", Spara.
- **Vecka**: sessions against the weekly target, day tiles with weights, what was done on training days, the week's weight chart, week note. Swipe or ‹ › between weeks; tap a day to edit or clear it.
- **Backup**: export to a JSON file (share sheet on the phone, download on the PC) and import with a check of the file.
- **Install check**: "Installera appen först" when the app is opened in Safari instead of from the home screen.
- **Offline and installable** (PWA); publishes to GitHub Pages on every push.
- **One-time Excel import** script (`npm run import-excel`): turns `training_2026.xlsx` into a backup file and checks sessions per month against the sheet.
- Månad, Framsteg and År are placeholders until Stage 2.

## 2026-12-15 · Spec and design

Commit `fb879a4`

- [SPEC.md](SPEC.md): the agreed design for the app.
- `design/mockups.html`: the chosen visual style, "H · Klar".
