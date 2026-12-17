# Training app — specification

Replaces `training_2026.xlsx` with a phone-first app that is easier to follow, nicer to look at, and used on an iPhone instead of opening the computer.

## Goals

1. **Easy to log**: logging a day takes under 10 seconds on the phone.
2. **Easy to follow**: one glance shows how the week and month are going.
3. **Nicer presentation** than the spreadsheet: clean charts and summaries.

Single user. No accounts, no sharing.

## Platform

- **PWA** (installable web app). Install on the iPhone: Safari → Share → *Add to Home Screen*. Runs full-screen and fully **offline** after the first load.
- **Stack:** React + TypeScript + Vite, Dexie (IndexedDB) for storage, Chart.js for charts, vite-plugin-pwa for offline/install.
- **Language:** Swedish UI.
- **Design:** follows the `apple-design` skill: iOS look and feel, spring motion, swipe gestures, sheets, respects reduced motion, follows system light/dark mode, large tap targets.
- **Navigation:** bottom tab bar: **Idag / Vecka / Månad / Framsteg / År**. Wide windows (from 1024 px) get a left sidebar instead (see Desktop version).
- **Colors:** one consistent color per session type, used everywhere.

## Hosting and data safety

- **Hosting:** GitHub Pages from this repo, which is made **public**. The host only delivers the app files and updates. **Training data is never sent to it.** Anyone opening the URL gets their own empty copy.
- **Updates:** every push to `main` deploys automatically; the phone picks up the new version the next time it's online.
- **Safety measure 1, `.gitignore`:** blocks `*.xlsx`, `*.xls`, `*.csv` and backup files (`*.backup.json`, `backups/`) from ever being committed.
- **Safety measure 2, keep personal files out of the repo folder:** after the one-time import, `training_2026.xlsx` moves out of the repo folder (e.g. to `Documents\training_2026.xlsx`). Backups are saved to iCloud Drive, never into the repo.
- The repo contains **only app code**: nothing about the user's weight, training or notes.

## Data storage

- The **phone is the main device**: data lives in the installed home-screen app's own storage. The PC may hold a copy, read in from a backup, that can also be edited behind a lock (see Desktop version).
- On iOS the home-screen app's storage is **separate from Safari**. If the app is opened in a regular Safari tab, it shows an *"Installera appen först"* screen instead of letting you log. This install check applies to the **iPhone only**; computers open straight in, with a welcome screen when there is no data yet.
- ⚠️ On iOS, **removing the home-screen icon deletes the app's data**. Backups matter.
- **Export backup:** a JSON file through the iOS share sheet; save it to iCloud Drive.
- **Import backup:** load a backup file. It **merges by default** (day by day, newest change wins, with a preview first) and can also **replace all data** for restoring from scratch. Used on the PC (same app in a desktop browser, via iCloud Drive / iCloud.com), on the phone for changes made on the PC, and for restoring.
- **Backup reminder:** a banner on Idag (phone) when the last export is more than 30 days old or there is none. "Inte nu" hides it for 7 days.
- **Excel export:** monthly or yearly `.xlsx`, as an archive that doesn't need the app: sheet *Dagar* (one row per day: date, weekday, week, status, sessions, session types, weight, exercises, note), sheet *Pass* (one row per set) and sheet *Veckoanteckningar*. In Inställningar on both devices.
- Built so cloud sync could be added later without a rewrite (keep storage behind a small repository layer).
- **No notifications** in version 1. iPhone web apps need a push server for those. Use an iPhone Reminder for daily weigh-ins.

## Data model

**Day** (one per date)
- `date` (ISO date)
- `weight`: kg, one decimal, optional, at most one per day
- `status`: `training` | `rest` | `away` | `unlogged` (no record = unlogged)
- `sessionTypes`: zero or more session type ids (several per day allowed, like the old `xo`)
- `note`: free text, optional
- `exercises`: list of exercise entries
- `updatedAt`: when the day last changed (used by the merge import)
- `deleted`: a cleared day is kept as an empty record with this marker and an `updatedAt`, so a merge with another device's copy does not bring it back. The screens never show these markers.

**Session type** (editable list): name, short name for legends, color, `updatedAt`. Seeded with **Styrketräning** (short "Styrka"; id and color token `hantel`, kept from when it was called Hantelträning) and **Kondition**.

**Exercise** (editable list): name, measurement type, the session type it belongs to, and `updatedAt`:
- `reps`: reps per set
- `time`: seconds per set
- `weightReps`: weight × reps per set
- `cardio`: minutes + average watts
- `run`: distance in km + total time; the pace (min/km) is worked out, not typed
- `swim`: distance in meters (steps of 25 m)

Seeded with:
| Exercise | Session type | Type | Extra |
|---|---|---|---|
| Pull-ups | Styrketräning | reps | band assistance yes/no |
| Armhävningar | Styrketräning | reps | variant: knä / full |
| Planka | Styrketräning | time | |
| Bulgarian split squats | Styrketräning | weightReps | |
| Cykel | Kondition | cardio | (id `cykling`, called Cykling before) |
| Löpning | Kondition | run | |
| Simning | Kondition | swim | var: pool / sjö |
| Hopprep | Kondition | time | sets of seconds, like Planka |

An exercise entry counts (in Vecka, Månad, Framsteg and the Excel export) only while its session type is on for that day. Turning a type off hides its entries; they stay saved and come back when it is turned on again. Database version 3 renames the type and adds the new exercises on devices that already have data; days are not touched.

**Exercise entry:** exercise id, sets/values per its type, optional note.

**Week note:** free text per ISO week (weeks start Monday), with `updatedAt`; a removed note is kept as a deleted marker.

**Settings** (shared through backups): start date (**2026-04-16**, used for "days since start" and the training-week counter), weekly session target (default **3**), optional goal weight, `updatedAt`.

**This device's own record** (never in backups): last backup export time, the last backup read in (when it was exported and from which device), and the changes made here since the last export.

**Backup file:** JSON, `format` **2** (Stage 2): everything above including deleted markers, plus `exportedAt` and the exporting device (`phone` / `computer`). Format **1** files (Stage 1) still import: records without `updatedAt` count as older than any stamped change. The database upgrade from Stage 1 keeps every record and only fills in the missing `updatedAt` values.

### Rules

- Every past day can be edited or cleared.
- **Away** days are left out of statistics such as sessions per week, averages and streaks.
- Years run on continuously: no per-year files. Year views have a year selector.
- A "session" counts once per session type per day (a day with both types counts as 2, matching the old sheet's `xo` = 2).

## Screens

1. **Idag**: quick logging: weight, status, session type toggles, quick exercise entries, note. Start screen.
2. **Vecka**: Mon–Sun grid (a nicer version of the sheet's week grid), weekly note, progress toward the weekly target.
3. **Månad**: calendar with each day colored by status/session type; sessions overall and per type; exercise counts per exercise; average weight and change; weight chart for the month with the 7-day average; comparison with the previous month; swipe between months.
4. **Framsteg**: weight chart with the 7-day average and goal-weight line; sessions per week/month; chart and personal best per exercise (e.g. pull-up max over time).
5. **År**: replaces the sheet's `tot` tab: total sessions, kg lost, days since start, sessions per month bars, year selector.

## Visual design

The chosen look is **"H · Klar"** in [`design/mockups.html`](design/mockups.html). Open that file in a browser as the visual reference; it has light/dark and real-size (390×844) toggles, and its CSS holds the exact values. `design/mockups-v1.html` to `-v3.html` are earlier rounds, kept for history only. Don't build from them. Framsteg, År and the desktop layout come from the Stage 2 round, [`design/mockups-stage2.html`](design/mockups-stage2.html) (see "Stage 2" below).

### Principles

- **Calm, sharp, minimal.** Thin 1 px borders instead of shadows, small corner radii, no decoration.
- **One fact once per screen.** A value (weight, goal progress, a count) appears in only one place on a screen. Different screens may repeat it.
- **Color carries meaning only:** session types, rest days, today, and primary buttons. Everything else is neutral (near-black indigo text on white and light gray).
- **Every screen starts with a light gray header** holding that screen's most important number(s). Details go in cards below it.
- Follows the `apple-design` skill for motion and interaction (see Platform).

### Colors

**All colors are theme tokens, defined in one file, so the palette can be changed later by editing hex values in one place.**

- Put every color in a single file, `src/theme/colors.css`, as CSS custom properties: the light values in `:root`, the dark values in `:root[data-theme="dark"]`.
- **Light/dark choice:** Inställningar (the ⋯ button on Idag) → Utseende: **Auto** (follows the phone, default), **Ljust** or **Mörkt**. Stored on the device only, not in backups. The app sets `data-theme` on `<html>` before the first paint.
- **Dark mode is neutral dark grey**, not blue: grey backgrounds, cards and borders; color stays only where it carries meaning (session types, rest days, accent).
- Components, CSS and charts use only token names (`var(--accent)`), never hex values. Chart.js reads the tokens with `getComputedStyle` when it draws, and redraws when the color scheme changes.
- Session types store a **token name** in their `color` field (seeded: `hantel`, `kondition`), not a hex value, so changing the theme file recolors them everywhere. A new session type gets the next free spare token (`type-3` … `type-6`).
- Changing the palette later = edit the hex values in `colors.css` (both the light and the dark row). Nothing else changes.

| Token | Used for | Light | Dark |
|---|---|---|---|
| `--bg` | Screen background | `#F7F8FB` | `#161618` |
| `--card` | Cards, sheets' inner cards, header buttons | `#FFFFFF` | `#222225` |
| `--border` | 1 px card borders and dividers | `#E3E6EF` | `#333337` |
| `--header` | Screen header band | `#E7EAF1` | `#1D1D20` |
| `--text` | Main text and numbers | `#13173D` | `#F2F2F4` |
| `--text2` | Secondary text, card headings | `#5D6283` | `#A1A1A8` |
| `--text3` | Faint text, future days, chart dots | `#A7ABC4` | `#5E5E66` |
| `--fill` | Segmented control track, empty bars | `#EEF0F6` | `#2A2A2E` |
| `--fill2` | Progress bar track, off switches | `#DCE0EB` | `#3A3A3F` |
| `--segment-on` | Selected segment | `#FFFFFF` | `#4A4A50` |
| `--accent` | Primary buttons, selected chips, today ring, goal bar | `#2B338E` | `#FCFCC6` |
| `--on-accent` | Text on accent | `#FFFFFF` | `#1A1A1C` |
| `--hantel` (`type-hantel`) | Hantelträning | `#4D6DD1` | `#6F8CEB` |
| `--on-hantel` | Icon/text on Hantelträning fill | `#FFFFFF` | `#FFFFFF` |
| `--kondition` (`type-kondition`) | Kondition | `#84D1D1` | `#84D1D1` |
| `--on-kondition` | Icon/text on Kondition fill | `#13173D` | `#161618` |
| `--kondition-ink` | Kondition icon/text on white (unselected toggle) | `#3A9C9C` | `#84D1D1` |
| `--rest` | Vila (rest day) | `#FCFCC6` | `#34341F` |
| `--on-rest` | Moon icon on rest tile | `#8E8A45` | `#FCFCC6` |
| `--away` | Borta stripes | `#A7ABC4` | `#5E5E66` |
| `--chart-line` | Weight line (7-day average) | `#4D6DD1` | `#6F8CEB` |
| `--positive` | Weight going down (−0,3 kg) | `#2B338E` | `#A0E3E2` |
| `--tab-inactive` | Inactive tab icons/labels | `#8E93AD` | `#7C7C84` |
| `--tab-bar` | Translucent tab bar (with `backdrop-filter: blur(20px) saturate(180%)`) | `rgba(255,255,255,.92)` | `rgba(22,22,24,.9)` |
| `--type-3` … `--type-6` | Spare colors for new session types | `#9B8AD8`, `#E3A36B`, `#6FB58C`, `#D97A9B` | `#B3A6EA`, `#F0B987`, `#8CCBA5`, `#E899B5` |

How the day states are drawn (week tiles, calendar, markers):
- **Hantelträning** / **Kondition**: filled with the type color (tiles) or a light tint of it with a 3 px solid bar along the bottom (calendar: 17 % tint for Hantelträning, 30 % for Kondition).
- **Both types**: diagonal split, Hantelträning top-left, Kondition bottom-right.
- **Vila**: `--rest` fill with a moon icon (tiles); 55 % `--rest` in the calendar.
- **Borta**: diagonal stripes in `--away`.
- **Ej loggad** (past, nothing logged): 1 px `--border` outline, no fill.
- **Future days**: number in `--text3`, no fill.
- **Today**: 2 px gap plus a 1.5 px ring in `--accent`.

### Typography

- System font: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", system-ui, sans-serif` (SF Pro on the iPhone). All numbers use `font-variant-numeric: tabular-nums`.
- Header title: 30 px, weight 650, letter-spacing −0.028em. Header subtitle (date/range): 14 px, `--text2`.
- Header key number: 60 px weight 600, letter-spacing −0.04em (Idag weight); 48 px (Vecka sessions); 30 px (Månad's three stats). Unit ("kg") 20 px weight 500 in `--text2`.
- Card heading: 12 px, weight 600, UPPERCASE, letter-spacing +0.07em, `--text2`.
- Body 15–17 px regular; meta text 12–13 px `--text2`.
- Size and spacing in `rem` so the layout scales with the text size.

### Shapes and components

- **Header:** full width, `--header` background, 1 px `--border` bottom line, extends up under the status bar. Holds the title, subtitle, ‹ › buttons where the screen pages (Vecka, Månad, År), and the key number(s). Header buttons are 44×44 (32×32 for ‹ ›), radius 10/7, `--card` with a 1 px border.
- **Cards:** `--card` background, 1 px `--border`, radius 10, padding 14×16, 16 px side margins, 12 px gap. No shadows.
- **Segmented control** (Träning / Vila / Borta): `--fill` track, radius 8; the selected segment is `--segment-on` with a faint shadow.
- **Session type toggles:** two equal buttons, 44 high, radius 8. Selected: filled with the type color, `--on-…` text, check mark. Unselected: 1 px border, type-colored icon.
- **Steppers:** a joined `[ − | + ]` control (or `[ − | 6 | + ]` for sets), 40 high, 1 px border, radius 8.
- **Set values:** small boxes, 30 high, radius 6, 1 px border.
- **Day tiles:** 40×40, radius 6. **Calendar cells:** 42 high, radius 6, 4 px gap.
- **Icons:** thin line icons (stroke 1.7–2): dumbbell = Hantelträning, bike = Kondition, moon = Vila. The "both" tile shows both icons small in opposite corners.
- **Primary button:** full width, 50 high, radius 8, `--accent` with `--on-accent` text.
- **Sheets:** half-sheet from the bottom, top radius 14, grabber, scrim `rgba(0,0,0,.38)`, drag down to dismiss.
- **Tab bar:** translucent `--tab-bar` with blur, five tabs (Idag / Vecka / Månad / Framsteg / År), thin line icons; the active tab is `--accent`.

### Screens

**Idag**
- Header: "Idag", the date ("Torsdag 17 december"), label VIKT, the weight as the key number with `[−]` `[+]` buttons (steps of 0,1 kg, prefilled with yesterday's weight; tapping the number opens a decimal keypad), and "Igår 86,7" under it.
- Behind the weight, faded: this month's weight curve (7-day average) as a background decoration. `--chart-line` with a gradient fill, about 50 % opacity, fading out toward the left so the number stays readable. No axes or labels.
- Cards: **Dagen** (segmented status + the session type toggles Styrketräning and Kondition), then one card per type that is on, then **Anteckning**:
  - **Övningar** (only while Styrketräning is on): one row per strength exercise (name and set values); "+ Lägg till" in the card heading.
  - **Kondition** (only while Kondition is on): four choices in a 2 × 2 grid, **+ Cykel**, **+ Löpning**, **+ Simning**, **+ Hopprep**, then one row per logged entry. Tapping a choice opens the sheet for that exercise directly.
- Not on this screen: week graph, 7-day average, week number.

**Logga set** (sheet from "Lägg till" or a Kondition choice)
- From "Lägg till": title "Lägg till övning" with a close button, and a picker with only that type's exercises as a row of chips (selected = `--accent`). From a Kondition choice: the exercise's name as the title and no picker. Editing an entry: "Ändra …" and a "Ta bort" link.
- Strength exercises and Hopprep: a card with the heading "Reps" or "Sekunder" (shown once) and one row per set: "Set 1" + `[ − | 6 | + ]`, prefilled from last time, and a dashed "+ Set" row.
- Cykel: Tid (min) and Snitteffekt (W). Löpning: Distans (km, steps of 0,1), Tid (min + s), and Tempo worked out ("5:29 min/km"). Simning: Distans (m, steps of 25) and Var: Pool / Sjö.
- Exercise options as their own row (e.g. "Med gummiband" switch for pull-ups), then "Förra gången: 6 · 5 · 5", then the "Spara" button.

**Vecka**
- Header: "Vecka 51", "14–20 december", ‹ › to change week (also swipe). Key number: "4 av 3 pass" with a check mark when the target is reached and a goal bar (`--accent` on `--fill2`). The goal appears only here.
- Cards: the **week tiles** (M T O T F L S letters, a tile per day, that day's weight under each tile), then **what you did** on training days only (weekday + a short summary like "Pull-ups 6·5·5 · Cykling 30 min, 132 W", without repeating the type or the weight), then the **week weight chart** (thin line, header "VIKT" with "Snitt 86,7 kg · −0,5"), then **Veckoanteckning**.
- Not on this screen: training-week number, per-type count cards, a second goal line.

**Månad**
- Header: month name and year, ‹ › to change month (also swipe). Key numbers as three columns split by thin lines: sessions ("12", "pass, +2 mot nov"), average weight ("87,2", "snittvikt, kg"), change ("−1,4", "kg i december").
- Cards: **calendar** (day states as above) with a legend that carries the counts ("Hantel 6 · Kondition 6 · Vila 4 · Borta 2"), **weight chart** (daily weights as small `--text3` dots joined by a thin line, 7-day average as a 3 px `--chart-line`, dashed gridlines in `--border`, axis labels 10 px `--text2`), **Övningar** (exercise name + count per row).
- Not on this screen: separate per-type count cards (the legend has them).

### Stage 2: Framsteg, År and the desktop layout

Approved 2026-12-15. The visual reference is [`design/mockups-stage2.html`](design/mockups-stage2.html). It has switches for device (phone, PC 1440 and 1100 wide), screen and light/dark. Where it shows A/B options, the one marked **Chosen** is the decision; the other is kept only for reference. Same tokens, header band, cards and one-fact rule as above. No new color tokens: tints use `color-mix()` on existing tokens.

Chosen options: weight chart **A** (dots + average line), personal bests **B** (pick one exercise), year overview **A** (bars per month), PC header **A** (numbers beside the title). Rejected: a smooth-area weight chart, one card per exercise, a year heatmap, PC numbers under the title.

**Charts (all screens)**
- **Weight chart:** daily weights as small `--text3` dots, joined by a thin `--text3` line only when about 40 days or fewer are shown. The 7-day average is a 3 px `--chart-line`. The goal weight is a dashed `--text3` line labelled "Mål 84 kg" at the right. Dashed gridlines in `--border`, axis labels 10 px `--text2`. The newest point of the average is a `--chart-line` dot with a 2 px `--card` ring. A gap with no weights for 7 days (e.g. away) breaks the average line. Long periods label the months, short ones label the days.
- **Session bars:** stacked by session type, Hantelträning at the bottom and Kondition on top, with a 1.5 px gap and radius 2. The weekly target is a dashed `--text3` line with its number at the left. The label of the current week or month is bold `--accent`. On År each bar has its count above it.
- **Exercise chart:** the best value of each session over time, as a thin line with small dots in the session type's color (`--hantel` for strength exercises, `--kondition-ink` for Kondition exercises). The personal best is a ring in `--accent` on a `--card` fill.
- **Legends** go under the chart: 12 px `--text2` with small swatches (dot = daily weight, line = 7-day average, dashed = goal).

**Framsteg (phone)**
- Header: "Framsteg", "Sedan 16 april", label VIKT, the latest weight as the 60 px key number, and under it "−3,8 kg sedan start · 2,4 kg kvar till målet" (the change in `--positive`). The "kvar till målet" part only shows when a goal weight is set.
- Card **Vikt**: segmented control 1 mån · 3 mån · 6 mån · Allt (default Allt), the weight chart, the legend.
- Card **Pass per vecka**: a small Vecka | Månad segmented control in the card heading. 12 weeks (or 12 months) of stacked bars with the target line. The legend row ends with "Snitt 3,2 per vecka", which leaves out the current week and weeks spent mostly away.
- Card **Rekord** (personal bests, option B): exercise chips at the top of the card (picker style, selected = `--accent`). Under them: heading REKORD with the date at the right; the record as a 34 px number with its unit; a 140 px chart with min/max gridlines and month labels; then SENASTE PASSEN, the last 4 sessions as date + set boxes. Opens on the first exercise (Pull-ups).
- Record rules: reps exercises = most reps in one set ("7 reps"); Planka = longest hold ("90 s"); weight × reps = heaviest weight, then most reps at that weight ("14 kg × 10"); Cykel = highest average watts ("136 W · 30 min"); Löpning = fastest pace, then longest distance ("5:29 min/km · 5,2 km"; its chart axis is flipped so faster is up); Simning = longest distance ("1 500 m"); Hopprep = longest set, like Planka.

**År (phone)**
- Header: the year as the title with ‹ › (dimmed where there is no data or the year is in the future), "Sedan start 16 april", and three columns: total sessions ("pass"), "kg i år", "dagar sedan start".
- Card **Pass per månad**: 12 bars labelled J F M A … D, counts above the bars, the current month's label in `--accent`, a legend with the year's count per type.
- Card **Månader**: one row per month that has data: name (current month bold, with "hittills"), sessions, average weight.

**Desktop layout**
- **Width:** the wide layout starts at a 1024 px window width; grids that can go 3 across do so from 1300 px (2 across below that).
- **Sidebar:** 232 px wide, `--card` with a 1 px `--border` on the right. At the top, the app icon (28 px, radius 7, `--accent` with the dumbbell) and "Träning". Items are 36 px high, radius 8, a 20 px line icon and a 14 px label. The selected item has a `--fill` background, weight 600 and an `--accent` icon. Order: Idag and a divider (only while unlocked), then Vecka, Månad, Framsteg, År. Inställningar (sliders icon) sits at the bottom.
- **Top bar:** 52 px high, `--card` with a bottom border, above the content only (not over the sidebar). On the left, a phone icon and "Data från telefonen · 14 dec 21:30" (13 px `--text2`). On the right, **Uppdatera** (outline button, 32 px high, download icon), a thin divider, then the lock icon, "Redigera" and a small switch (40×24). Unlocked: open-lock icon in `--accent`, switch on in `--accent`.
- **Unsaved changes:** the left side becomes an `--accent` dot, "3 ändringar finns inte på telefonen än" (weight 600) and a filled **Exportera** button (share icon).
- **Unlock prompt:** turning Redigera on with data more than a day old opens a popover under the switch, with an arrow: "Datan är 3 dagar gammal", one sentence suggesting a fresh backup first, then **Hoppa över** and **Läs in backup**. The switch shows a focus ring while it is open.
- **Header band:** same as on the phone, padding 28×32. The title and subtitle sit on the left with ‹ › right next to them; the key numbers sit on the right as columns split by thin lines (30 px numbers). Vecka shows "5 av 3 pass ✓" with the goal bar (17 rem wide) on the right. On the PC, Framsteg shows three columns: senaste vikt, kg sedan start, kg kvar till målet.
- **Body:** padding 24×32; cards in a grid with a 16 px gap and no outer margins.
- **Vecka:** week tiles card across the full width (56 px tiles, labels like "Mån 7", weight under each). Below it, two columns (1.3 : 1). Left: each training day with every exercise as a row with its set boxes, plus the day note. Right: the week's Vikt card (thin line through the weights, day letters on the x axis, "Snitt 87,1 kg · −0,6") and Veckoanteckning.
- **Månad:** two columns (1.25 : 1). Left: a large calendar with 84 px cells, the day number top-left and the weight bottom-right (12 px `--text2`), weekday headings Mån … Sön, and the legend with counts. Right: the Vikt chart (7-day average) and the Övningar counts (only exercises done that month).
- **Framsteg:** the Vikt card across the full width (period control in the card heading, chart 300 px high). Below it, a grid: Pass per vecka (16 weeks) in the first cell and the Rekord card spanning the remaining columns.
- **År:** Pass per månad across the full width (bars up to 46 px wide, counts on the bars, month abbreviations). Below it, Månader as a table: Månad · Pass · Hantel · Kondition · Vila · Borta · Snittvikt · Mot månaden innan (decreases in `--positive`), with a Totalt row.
- **Editing a day (unlocked):** clicking a day in Vecka or Månad opens a centered panel (28 rem wide, radius 14, `--bg`, scrim) with the same cards as the phone's day sheet (Vikt with stepper, Dagen, Övningar with Lägg till, Anteckning, Rensa dagen). Its footer says "Ändringar sparas direkt" and has a **Klar** button. While unlocked, calendar cells get a thin outline on hover.
- **Idag on the PC (unlocked):** the phone layout in a centered column, at most 36 rem wide. Not mocked up.
- **Welcome screen:** no sidebar or top bar. A centered 31 rem column: app icon (64 px), "Välkommen till Träning", one lead sentence, the primary button "Läs in en backup från telefonen", a card "Så hittar du backupen" with 3 numbered steps (export on the phone to iCloud Drive; iCloud Drive in File Explorer; click the button and pick the file), and a tip line pointing at the install icon in the address bar.
- **Merge import:** a centered panel "Läs in backup". First a file card (file name, "Exporterad från telefonen 17 dec 07:15"). Then a card "Det här händer" with the summary as a 20 px line ("3 nya dagar, 5 uppdateras, inget tas bort") and the affected days listed: a tag ("Ny dag" tinted `--accent`, "Uppdateras" neutral), the date and what changed. Then one sentence on how the merge works. Footer: **Ersätt all data…** as a red text button on the left; **Avbryt** and **Slå ihop** (primary) on the right. Ersätt all data asks for confirmation before it does anything.
- **Buttons and shadows on the PC:** in panel footers the primary button is rightmost. Floating layers (the centered panels and the popover) are the only places with a soft shadow.

## Desktop version

The same app, at the same address, used on the Windows PC. Decided 2026-12-15. Where this section conflicts with earlier sections, this section wins (see "Changes elsewhere" at the end).

### Purpose

- The phone is where days are logged. The PC is mainly for **looking**: long charts, month and year reviews, Excel export. It is used **now and then** (e.g. a weekly or monthly review).
- The PC **can also edit**, behind a lock. Typical case: away for a week, or the phone is dead, and it's easier to catch up on the computer.

### One app, two layouts

- **Responsive:** the layout follows the **window width**. Narrow (phone, or a narrow PC window) = the current single column. Wide (roughly wider than a tablet) = several columns with bigger charts.
- Same tokens, fonts, header band with key numbers, cards and one-fact rule as on the phone. Only the arrangement changes.
- **Desktop navigation:** a left **sidebar** instead of the bottom tab bar: **Vecka · Månad · Framsteg · År**, with **Inställningar** at the bottom. **Idag** appears at the top of the sidebar only while editing is unlocked. The app opens on **Månad**.
- Wide layouts, in short (details in Visual design → Stage 2):
  - **Vecka:** week tiles across the top; "what you did" and the week weight chart side by side below; the week note beside them.
  - **Månad:** large calendar on the left; weight chart on the right with the exercise counts under it.
  - **Framsteg:** one big weight chart across the full width; sessions per week and the exercise cards in a grid below.
  - **År:** the 12 monthly bars across the full width; the month list as a table below.
- **Mockups:** done and approved 2026-12-15 in [`design/mockups-stage2.html`](design/mockups-stage2.html) (phone Framsteg and År, desktop Vecka, Månad, Framsteg and År, and the desktop states). The decisions are written up in Visual design → Stage 2.

### Install and first start

- **Installable** from Edge or Chrome (install icon in the address bar): own window, Start-menu and taskbar icon, works offline. A plain browser tab also works. On Windows the tab and the installed app **share storage**, so nothing is lost either way.
- On a computer the **"Installera appen först" screen is not shown**. The app opens straight in. With no data yet it shows a **welcome screen**: "Läs in en backup från telefonen" with a button, plus a short hint that the app can be installed from the address bar.
- The iPhone keeps its install screen exactly as it is.

### View mode and the edit lock

- **Two separate switches:** the *layout* follows the window width; **view mode follows the device**. On a computer, editing is locked whatever the window size. The iPhone always edits.
- The PC **always opens locked** (view mode): no editing controls, no Idag.
- A **top bar** on the PC shows how fresh the data is, e.g. **"Data från telefonen · 14 dec 21:30"**, with an **Uppdatera** button (opens the file picker) and a **Redigera** switch with a lock icon.
- Unlocking Redigera makes the PC edit like the phone: click a day in Vecka or Månad to edit or clear it, edit week notes, log days in Idag. It stays unlocked until locked again or the app is closed.
- When unlocking and the PC's data is **more than a day old**, a gentle prompt suggests reading in the latest backup from the phone first. It can be skipped (the merge below makes that safe).
- After PC edits, the top bar shows **"N ändringar finns inte på telefonen än"** with an **Exportera** button, until a backup has been exported.

### Moving data between phone and PC

- **Manual, no automatic sync.** Phone → PC: Idag → ⋯ → Exportera backup → iCloud Drive; on the PC, Uppdatera / Läs in backup. PC → phone: Exportera on the PC to the iCloud Drive folder; on the phone, Läs in backup from the Files app.
- On the PC, Apple's free **iCloud for Windows** puts iCloud Drive in File Explorer, so the backup just appears there (iCloud.com download also works).
- **Import merges by default** (on both devices, same code):
  - The two copies are compared **day by day**, and the version with the newer `updatedAt` is kept. Days changed on only one device always survive.
  - The same day changed on both devices: the newer change wins for that whole day.
  - **Cleared days leave a "deleted" marker** (with `updatedAt`) instead of disappearing, so a merge does not bring them back from the other copy.
  - **Week notes, settings, session types and exercises** follow the same newest-wins rule, so they all carry `updatedAt`.
  - Before anything changes, the import screen shows what will happen, e.g. "3 nya dagar, 5 uppdateras, inget tas bort". Main button: **Slå ihop**.
  - **Ersätt all data** stays as a second, clearly marked option, for restoring from scratch.
- **The PC copy is a spare backup:** Exportera backup stays in the PC's Inställningar (also when locked), so a lost phone can be restored from the PC (as fresh as the last import).
- **Sync later:** if moving files by hand gets annoying, automatic sync is the next step. It would need an account and a server holding the data. The `updatedAt` stamps and deleted markers are what it would build on.

### Other details

- **Excel export:** same button in Inställningar on both devices. On the PC it saves to Downloads; on the phone it uses the share sheet.
- **Light/dark:** the same Utseende setting. **Auto** follows Windows' light/dark setting. Each device remembers its own choice.
- **Built together with Stage 2:** Månad, Framsteg and År are built with both layouts from the start, Vecka gets its wide layout in the same stage, and the desktop parts (sidebar, top bar, edit lock, welcome screen, merge import) are part of Stage 2.

### Changes elsewhere (applied when Stage 2 was built, 2026-12-15)

- **Data storage:** data is no longer "only on the phone". The phone is the main device, and the PC may hold a copy that can also be edited. "Import backup" merges by default instead of replacing.
- **Data model:** `updatedAt` on every day, week note, session type, exercise and the settings; a deleted marker for cleared days. Backup format version goes up, and older backup files must still import.
- **Install check:** the install screen applies to the iPhone only; computers get the welcome screen.
- **Delivery → Stage 2:** done; the desktop items and the mockup round are listed there.

## Delivery

**Stage 1**
- Project setup (Vite + React + TS, PWA, GitHub Pages deploy, `.gitignore`)
- Data layer (Dexie) and seed lists
- **Idag** and **Vecka** screens
- Backup export / import
- One-time Excel import script → backup file
- Install check ("Installera appen först")

**Stage 2** (built 2026-12-15)
- Mockup round: phone Framsteg and År, desktop layouts and states. Done and approved 2026-12-15 ([`design/mockups-stage2.html`](design/mockups-stage2.html)).
- **Månad**, **Framsteg** and **År** screens, each with the phone and the wide layout
- Wide layout for **Vecka**
- Desktop navigation: the sidebar instead of the tab bar on wide windows; the app opens on Månad on a computer
- Top bar on computers: data freshness, Uppdatera, the Redigera lock (computers open locked), the unlock prompt, and "N ändringar finns inte på telefonen än" with Exportera
- Editing on the PC while unlocked: Idag in the sidebar, and days opened from Vecka and Månad in a centered panel
- Welcome screen on computers instead of the install screen
- Merge import with a preview ("3 nya dagar, 5 uppdateras, inget tas bort"; Slå ihop, or Ersätt all data): `updatedAt` on all records, deleted markers for cleared days, a new backup format version that still reads old files
- Exportera backup in Inställningar on the PC too (also while locked)
- Excel export (same button in Inställningar on both devices)
- Weekly target and goal weight in the UI
- Backup reminder banner

## One-time import of `training_2026.xlsx`

A script run on the PC reads the Excel file and writes a backup JSON that is imported in the app on the phone. The Excel file is never committed.

Source structure, as found in the file:
- Sheets `jan, feb, mars, april, maj, juni, juli, aug, sep, okt, nov, dec`, plus a summary sheet `tot` (derived only, so it is not imported).
- Data starts in April 2026; logging is sparse from September.
- Per month sheet:
  - `A1`: first day of the month (Excel serial date).
  - Rows 3–33: `B` = date (Excel serial), `C` = weight (kg), `D` = day note (`-` means empty).
  - Week grid in rows 3–8: `G` = `"vecka N"` (ISO week number), `H..N` = Mon..Sun codes: `x` = Hantelträning, `o` = Kondition, `xo` = both, `-` = away/no data, empty = rest/nothing.
  - A week that spans two months appears on **both** sheets. Cells for dates outside the sheet's month are filled with `-`, so **only take grid cells whose date falls inside that sheet's month**.
  - `F` in rows 3–8: the training-week counter since the start (week 1 = ISO week 16 of 2026, so training week N = ISO week N + 15).
  - `T`: weekly free-text notes, with headings like `"Vecka 3"` (the training-week counter) followed by note lines. Attach the lines to the matching ISO week as the week note. Do not try to pull exercise numbers out of the text.
  - Ignore the helper row `H9:N9` (current-week dates from `TODAY()`), the legend in `P3:Q6` and the summary cells in `Q10:Q14`.
- Mapping: a `-` grid cell for a date in the month → status `away`. `x`/`o`/`xo` → status `training` with those session types. Empty → no record (unlogged), unless a weight or note exists for that day.
