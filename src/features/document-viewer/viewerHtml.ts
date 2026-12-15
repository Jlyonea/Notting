import { PREVIEW_MARKER_PREFIX } from '../../shared/docx/previewMarkers';
import { docxPreviewScript, jszipScript } from './vendorScripts.generated';
import { createViewerScript } from './viewerScript';

const VIEWER_STYLES = `
  /* docx-preview centers the pages with flexbox: a page wider than the screen would spill to the left, out of reach.
     Auto margins center a narrow page and fall back to the left edge when the page is wider than the screen. */
  :root { --notting-background: #e9ecef; }
  html, body { margin: 0; padding: 0; background: var(--notting-background); touch-action: pan-x pan-y; }
  .docx-wrapper { padding: 12px !important; background: var(--notting-background) !important; align-items: flex-start !important; box-sizing: border-box; width: max-content; min-width: 100%; }
  .docx-wrapper > section.docx { margin-left: auto !important; margin-right: auto !important; margin-bottom: 12px !important; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25) !important; }
  [data-notting-index] { cursor: pointer; }
  .notting-selected { outline: 3px solid #1e88e5; outline-offset: 2px; background-color: rgba(30, 136, 229, 0.08); }
  .notting-insert-after { box-shadow: 0 4px 0 -1px #1e88e5; }
  .notting-insert-before { box-shadow: 0 -4px 0 -1px #1e88e5; }
  mark.notting-match { background: #fff176; color: inherit; padding: 0; border-radius: 2px; }
  mark.notting-match-current { background: #ffb74d; box-shadow: 0 0 0 2px #e65100; }
  .notting-draft { margin: 6px 0; padding: 6px 8px; border: 2px dashed #1e88e5; border-radius: 6px; background: rgba(30, 136, 229, 0.06); }
  .notting-draft-label { margin-bottom: 4px; font: 700 11px sans-serif; letter-spacing: 0.5px; text-transform: uppercase; color: #1e88e5; }
  .notting-draft-text { margin: 0; white-space: pre-wrap; }
  .notting-draft-image { display: block; max-width: 100%; height: auto; }
  .notting-draft-delete { outline: 3px solid #e53935 !important; background-color: rgba(229, 57, 53, 0.12) !important; text-decoration: line-through; opacity: 0.6; }
  .notting-draft-replaced { text-decoration: line-through; opacity: 0.35; }
  .notting-draft-blank { display: none !important; }
  body.notting-capturing .notting-selected { outline: none; background-color: transparent; }
  body.notting-capturing .notting-insert-after, body.notting-capturing .notting-insert-before { box-shadow: none; }
  body.notting-capturing .notting-draft-blank { display: block !important; }
  body.notting-capturing .notting-draft { display: none; }
  body.notting-capturing mark.notting-match { background: transparent; box-shadow: none; }
  body.notting-capturing .notting-draft-delete, body.notting-capturing .notting-draft-replaced { outline: none !important; background-color: transparent !important; text-decoration: none; opacity: 1; }
`;

/**
 * Builds the offline HTML page used by the WebView (no network access needed).
 */
export function buildViewerHtml(): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>${VIEWER_STYLES}</style>
</head>
<body>
<div id="container"></div>
<script>${jszipScript}</script>
<script>${docxPreviewScript}</script>
<script>${createViewerScript(PREVIEW_MARKER_PREFIX)}</script>
</body>
</html>`;
}
