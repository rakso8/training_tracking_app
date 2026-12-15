# Träning

A training log for the iPhone, replacing `training_2026.xlsx`. It's a web app you install on the home screen (a PWA). It works offline, and all data stays **only on the phone**. See [SPEC.md](SPEC.md) for the full design.

> This repository is public and contains only app code. Never put the Excel file or any backup file in this folder's git history: `.gitignore` blocks `*.xlsx`, `*.csv` and `*.backup.json`.

## Run it on the PC

```powershell
npm install
npm run dev
```

Open http://localhost:5173/training_tracking_app/. In a normal browser tab the app first shows **"Installera appen först"**. Click **Fortsätt i webbläsaren** to use it anyway. That button only appears on computers, not on the iPhone. Testing switches: `?browser=1` / `?browser=0` turns browser use on or off, and `?gate=1` always shows the install screen.

## Publish (GitHub Pages)

Every push to `main` builds the app and publishes it through `.github/workflows/deploy.yml`. One-time setup on github.com: the repo must be public, and **Settings → Pages → Source** must be **GitHub Actions**. The app is then at `https://<user>.github.io/training_tracking_app/`.

## Install on the iPhone

Open the address in **Safari**, then tap **Share → Add to Home Screen** and open **Träning** from the home screen. Removing the icon deletes the app's data, so export a backup now and then: Idag → ⋯ → Exportera backup → save to iCloud Drive.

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
| `src/data/seed.ts` | Starting session types and exercises |
| `src/screens/` | Idag, Vecka, sheets, install screen |
| `scripts/import-excel.ts` | The Excel → backup converter |
