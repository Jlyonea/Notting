import { PREVIEW_MARKER_PREFIX } from '../../shared/docx/previewMarkers';
import { docxPreviewScript, jszipScript } from './vendorScripts.generated';
import { createViewerScript } from './viewerScript';

const VIEWER_STYLES = `
  html, body { margin: 0; padding: 0; background: #e9ecef; }
  .docx-wrapper { padding: 12px !important; background: #e9ecef !important; }
  .docx-wrapper > section.docx { margin-bottom: 12px !important; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25) !important; }
  [data-notting-index] { cursor: pointer; }
  .notting-selected { outline: 3px solid #1e88e5; outline-offset: 2px; background-color: rgba(30, 136, 229, 0.08); }
`;

/**
 * Builds the offline HTML page used by the WebView (no network access needed).
 */
export function buildViewerHtml(): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes" />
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
