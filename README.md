# Träning

A training log for the iPhone, replacing `training_2026.xlsx`. It's a web app you install on the home screen (a PWA). It works offline, and the data lives on the phone. The same app also runs on a PC (wide layout, view mode with an edit lock), where it holds a copy read in from a phone backup. See [SPEC.md](SPEC.md) for the full design.

> This repository is public and contains only app code. Never put the Excel file or any backup file in this folder's git history: `.gitignore` blocks `*.xlsx`, `*.csv` and `*.backup.json`.

## Run it on the PC

```powershell
npm install
npm run dev
```

Open http://localhost:5173/training_tracking_app/. On a computer the app opens straight in: a welcome screen while there is no data, otherwise Månad in view mode (switch on **Redigera** in the top bar to edit). Testing switches:

- `?device=phone` / `?device=computer` acts as that kind of device (remembered); `?device=auto` forgets it.
- In phone mode, `?browser=1` / `?browser=0` turns use in a browser tab on or off, and `?gate=1` always shows the install screen.

Tests (merge rules for backup import, the Excel file):

```powershell
npm test
```

## Publish (GitHub Pages)

Every push to `main` builds the app and publishes it through `.github/workflows/deploy.yml`. One-time setup on github.com: the repo must be public, and **Settings → Pages → Source** must be **GitHub Actions**. The app is then at `https://<user>.github.io/training_tracking_app/`.

## Install on the iPhone

Open the address in **Safari**, then tap **Share → Add to Home Screen** and open **Träning** from the home screen. Removing the icon deletes the app's data, so export a backup now and then: Idag → ⋯ → Exportera backup → save to iCloud Drive. A banner on Idag reminds you when the last backup is more than 30 days old.

## Use it on the PC

Open the same address in Edge or Chrome and install it with the icon in the address bar. On the phone: Idag → ⋯ → Exportera backup → iCloud Drive. On the PC (with iCloud for Windows, iCloud Drive is in File Explorer): **Läs in en backup från telefonen** the first time, later **Uppdatera** in the top bar. Reading in a backup merges it day by day and shows what will change first. Changes made on the PC go back to the phone the same way: **Exportera** on the PC, then Läs in backup… on the phone.

## One-time import from Excel

```powershell
npm run import-excel -- C:\path\to\training_2026.xlsx
```

This writes `training-import.backup.json` next to the Excel file and checks the session count per month against the sheet. Put the backup in iCloud Drive, then load it on the phone: Idag → ⋯ → Läs in backup…. Delete the backup file afterwards and keep the Excel file outside this folder.

## Where things are

| Path | What |
|---|---|
| `src/theme/colors.css` | Every color, light and dark. Change the palette here only. |
| `src/data/repo.ts` | All reads and writes (Dexie/IndexedDB), backup import and export |
| `src/data/backup.ts` | Reading backup files (both formats) and the merge rules |
| `src/data/db.ts` | Database versions; the Stage 1 → 2 upgrade |
| `src/components/Chart.tsx` | Weight, session and exercise charts (Chart.js) |
| `src/lib/xlsx.ts`, `src/lib/excelSheets.ts` | Excel export |
| `tests/` | `npm test` |
| `src/data/seed.ts` | Starting session types and exercises |
| `src/screens/` | Idag, Vecka, Månad, Framsteg, År, sheets, import, welcome and install screens |
| `scripts/import-excel.ts` | The Excel → backup converter |
