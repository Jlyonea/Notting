/**
 * Search helpers that run inside the WebView. They are kept as a script string (Hermes cannot turn functions back
 * into source code) and are tested in Jest by evaluating the same string.
 *
 * The folding keeps one character per character, so match positions in the folded text are the same as in the
 * original text: accents are removed and letters become lowercase ("Ação" matches "acao").
 */
export const SEARCH_CORE_SCRIPT = `
function nottingFoldText(text) {
  var result = '';
  for (var i = 0; i < text.length; i++) {
	var character = text.charAt(i);
	if (character === '\\u00a0') {
	  result += ' ';
	  continue;
	}
	var decomposed = character.normalize ? character.normalize('NFD') : character;
	result += decomposed.charAt(0).toLowerCase().charAt(0);
  }
  return result;
}

function nottingFindMatches(text, query, maxMatches) {
  var foldedQuery = nottingFoldText(String(query || '').trim());
  if (!foldedQuery) {
	return [];
  }
  var foldedText = nottingFoldText(text);
  var limit = maxMatches || 500;
  var matches = [];
  var from = 0;
  while (matches.length < limit) {
	var index = foldedText.indexOf(foldedQuery, from);
	if (index < 0) {
	  break;
	}
	matches.push([index, index + foldedQuery.length]);
	from = index + foldedQuery.length;
  }
  return matches;
}
`;
