# Changelog

What has changed in the app, newest first. Each entry lists the commit, so the details can be found on GitHub. The app updates on the phone the next time it opens with an internet connection.

## Planned: Stage 2

From [SPEC.md](SPEC.md) → Delivery:

- **Månad**: calendar with each day's state, session counts per type, weight chart with 7-day average, comparison with the previous month, swipe between months
- **Framsteg**: weight chart with goal line, sessions per week, personal best per exercise
- **År**: total sessions, kg lost, days since start, sessions per month, year selector
- Excel export (monthly or yearly `.xlsx`)
- Weekly target and goal weight editable in the app
- Backup reminder banner when the last export is old
- **Desktop version** (SPEC.md → Desktop version): wide layout with a sidebar, opens locked with a Redigera switch, backup import that merges day by day instead of replacing, welcome screen instead of the install screen on computers
- Mockup round first: Framsteg and År on the phone, and the desktop layouts (done, see below)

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
