# Notting

Android app (React Native + Expo) to open a Word document (`.docx`) from the phone, view it, insert notes and images
at the chosen point and save it back as `.docx` (opens in Word), without needing Word.

## How it works

- `src/shared/docx`: Open XML logic (JSZip + xmldom). Content is inserted before/after a top-level body block
  (paragraph, table or content control); the rest of the document XML is kept untouched. Notes can be bold, colored
  and highlighted. Content written on an empty line takes the place of that line (`replaceBlank`; lines that hold a
  page or line break are kept). A tapped paragraph can be fully edited: text, bold, color, highlight, alignment and a
  new image (above, below or beside the text). Formatting is only rewritten when the user changed it, so the paragraph
  style and its mixed run formatting are kept otherwise, and the images it already has stay in place. Any block can be
  deleted, except the paragraph that holds a section break.
  A paragraph that holds only a picture is an image block (`imageBlock.ts`): its size, position (left/center/right),
  picture (replace, rotate, remove) and attached text can be edited. The attached text is the text beside a floating
  image, or the paragraph right below/above it linked with "keep with next" (`w:keepNext`, which Notting writes when it
  inserts an image and a text as two paragraphs) or with the Caption/Legenda style. Images added by older Notting
  versions have no link, so their text is edited as a separate paragraph.
- `src/features/document-viewer`: opens the `.docx` and renders it in a WebView with
  [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) (offline). A preview copy gets one bookmark per block,
  so a tap is mapped back to the block index. The WebView also shows a draft of the change at the chosen point before
  it is confirmed, highlights search matches and exports the rendered pages for the PDF. Pages open fitted to the
  screen width (scroll down to read) and can be zoomed from 40% to 400% with a pinch or the floating `− 100% +` buttons
  (the buttons stop at 100% on the way); tapping the percentage fits the width again. The zoom is handled by the page
  script (browser zoom is off), so the thumbnail is always captured at the fitted width. Tapping an empty line or the
  empty area of a page (side margins, space after the last paragraph) selects that spot to write there directly.
- `src/features/insert-content`: block action panel (insert before/after, edit or delete, with the same writing tools
  in insert and edit; small ✕ and confirm buttons on the line that shows the selected text, while the simpler
  "Escrever aqui" view for empty lines and empty page areas keeps its large Cancelar/Inserir buttons and has
  "Mais ações" for the full panel), formatting (small ⬆/⬇ buttons to insert before or after, bold, a text alignment
  button that cycles center/right/left, plus a 🎨 button that opens the text color and highlight options, on the same
  row as the 📎 button that offers camera or gallery), photo adjustment (native crop, rotate, width from 10% to 100% of
  the page with a slider, starting at 50%, left/center/right alignment, text above, below or beside the image, resized to at most
  1600 px; the keyboard closes once the image is attached) and undo/redo history (last 20 steps, in memory, cleared
  when switching documents). Tapping a picture of the document opens it in edit mode with the same image tools,
  starting from its current size and position (the picture is copied to the cache for the preview). A handle at the
  top of the panel resizes it: drag up to make it taller, down to make it shorter (`panelHeight.ts`: from 120 px up to
  100% of the space above the keyboard; it starts at the maximum available height unless a custom height was saved).
  The chosen height is saved in the settings. Status messages hide while the keyboard is open. Text beside the image is
  one paragraph with a floating image (`wp:anchor`, square
  wrapping, left or right) and a final break with `w:clear="all"`, so the next blocks start below the image; editing
  that paragraph keeps the image and the break. The "tap an empty line" hint and the status messages under the
  toolbar close with ✕ or a swipe to the right (the hint stays closed; a status comes back when its text changes).
- `src/features/search`: search bar inside the document (match counter, previous/next).
- `src/features/save-share`: editor toolbar in one row: document name (cut with …, a tap shows the full name in a
  bubble that closes on an outside tap), save button with a memory card icon (green when there are changes, ✓ when
  saved), undo, redo, documents and a ☰ menu (search, save as, share, PDF, versions, theme, close). "Save as" goes into
  a folder chosen by the user and share sends the file to Word, Drive, WhatsApp...
- `src/features/export-pdf`: exports the rendered pages to PDF (`expo-print`), saved to a folder or shared.
- `src/features/versions`: every save keeps the previous content as a version (last 10); a version can be restored.
- `src/features/settings` and `src/shared/ui`: light/dark theme (follows the system until the user taps the ☀️/🌙
  button, which always switches to the other theme and remembers it; the document page stays white), design system
  (buttons, icon buttons, action menu, loading overlay with progress messages). Questions and confirmations (delete,
  unsaved changes, versions, PDF) use styled dialogs (`showDialog` in `src/shared/ui/dialogRequests.ts`, shown by
  `DialogHost`) with a colored header (green, yellow, red, gray), the document name and large buttons.
- `src/features/document-library`: uploaded documents are stored inside the app (`<documents>/notting-library`,
  one `<id>.docx` per document plus an `index.json`), listed on the home screen and in the "Documents" modal of the
  editor. The list has a name search, favorites pinned on top (⭐) and a first-page thumbnail captured with
  `react-native-view-shot` (falls back to 📄 when the capture fails). "Save" overwrites the stored copy; switching
  or closing a document with unsaved changes asks to save, discard or cancel.
- Recovery copy: Android may kill the app while it is in the background, so when the app leaves the screen with unsaved
  changes they are written to `<id>-recovery.docx` (one per document, the most recent wins) without touching the saved
  version. After a restart the copy is shown in yellow under its document ("Unsaved copy, created when the app was
  closed") next to the previous version date; it can be opened, saved over the previous version (asks first) or
  discarded. Copies written while the app is still alive are removed when the user saves or discards normally.
  The list and the open document are refreshed as soon as the copy is written or removed. Tapping a document that
  has a copy asks which version to open (unsaved copy or previous version). If the previous version is open, Save
  stays enabled and asks what to do with the copy: open it, delete it, or save and delete/keep it.
  Status colors: green = saved, yellow = warning/unsaved, red = delete/discard.
- `src/features/permissions`: welcome screen on the first launch. It explains and asks for the camera and photos
  permissions, shows each state (green allowed, red denied, yellow pending) and opens the phone settings when one was
  denied. Word documents need no permission: each file is chosen in the Android document picker.
- `src/shared/errors` and the error dialog (`src/shared/ui/ErrorDialog.tsx`): errors are translated into messages the
  user understands (missing permission, damaged file, no space, ...) and shown in a styled window. Permission errors
  have an "Open settings" button; the original error stays under "Ver detalhes técnicos".
- `src/shared/encoding`: base64 helpers.

Expo Go only lets the app read files inside its own folders. Native modules that write into the real cache (document
picker copy, `expo-print`, `react-native-view-shot`) produce files the app cannot read, so the picked document is read
straight from its `content://` address and the PDF and thumbnail are returned as base64.

Android does not allow overwriting the original file returned by the document picker, so the edited document is saved
as a copy named `<original> (Notting).docx`.

## Requirements

- Node.js LTS (22.13+ or 24.3+)
- Expo Go app installed on the Android phone (same Wi-Fi network as the PC)

## Getting started

```bash
npm install          # also runs scripts/generate-webview-vendor.js (postinstall)
npx expo install --check
npm run typecheck
npm test
npm start            # scan the QR code with Expo Go
```

If the phone cannot reach the PC on the local network, use `npx expo start --tunnel`.

The app icon and splash screen (`assets/`) only show up in a development build or APK (`npx expo run:android` or EAS
Build); Expo Go always shows its own icon.

`src/features/document-viewer/vendorScripts.generated.ts` is generated by `npm install` (it embeds jszip and
docx-preview into the WebView) and is not committed. Run `node scripts/generate-webview-vendor.js` to regenerate it.

## Tests

Jest (`jest-expo`), test names in the `should ... when ...` format, one test file per tested file (`*.test.ts`).
