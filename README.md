# Text-to-PDF Manager

A starter cross-platform app built with React, Vite, jsPDF, IndexedDB and Capacitor.

## Included
- Paste/type text and generate A4 portrait PDFs
- Document name, category and date
- Local document history stored in IndexedDB
- Search by document name, category, date or text
- Reopen/reprint saved PDFs
- Responsive web UI suitable for Android WebView

## Requirements
- Node.js 20 or newer
- npm
- For Android builds: Android Studio and Android SDK

## Run on the web
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Build web version
```bash
npm run build
npm run preview
```
Deploy the `dist/` folder to any static web host. Use HTTPS for reliable browser storage.

## Create Android project
```bash
npm install
npx cap add android
npm run android:sync
npm run android:open
```
Then build/run the Android app from Android Studio.

For later web changes, run `npm run android:sync` before rebuilding the Android app.

## Important implementation notes
- Records and PDF blobs are stored in the browser's IndexedDB on that device/browser profile. They do not automatically sync between web and Android.
- The generated PDF uses jsPDF's built-in Helvetica font. For Urdu, Arabic, or other complex scripts, add and embed a suitable Unicode TTF font in `pdfService.js`.
- The browser preview opens the PDF in a new tab; browser/OS print controls handle printing. Android print behavior should be tested on the target device and may require a native print/share integration for a polished production release.
- The document date is editable. The creation timestamp is stored separately for sorting/history.
- This is a starter implementation, not a signed Android APK.


## HR daily report workflow
- Set a report title, category and date.
- Add one employee block per person with their name and daily work report.
- Generate one combined A4 PDF with the date and title at the top, a horizontal divider, employee name headings, work text and separators between people.
- Search report history by title, person name, report content, category or date.

## Weekly and monthly employee reports

Open **Weekly / Monthly** in the sidebar, choose a weekly or monthly period, and adjust the start/end dates if needed. The app reads saved daily reports in that date range, groups entries by employee name, sorts each employee's entries by date, and generates one A4 PDF. The combined PDF is saved in Report History and can be reprinted later. This feature uses the existing local IndexedDB history; it does not require a cloud database.
