import { SEARCH_CORE_SCRIPT } from './searchCore';

interface SearchCore {
  fold: (text: string) => string;
  find: (text: string, query: string, maxMatches?: number) => [number, number][];
}

function loadSearchCore(): SearchCore {
  // eslint-disable-next-line no-new-func
  return new Function(`${SEARCH_CORE_SCRIPT}; return { fold: nottingFoldText, find: nottingFindMatches };`)() as SearchCore;
}

describe('searchCore', () => {
  const core = loadSearchCore();

  it('should remove accents and lowercase while keeping the text length', () => {
	const text = 'Ação ÇÉ\u00a0ñ';

	const folded = core.fold(text);

	expect(folded).toBe('acao ce n');
	expect(folded).toHaveLength(text.length);
  });

  it('should find every match ignoring case and accents', () => {
	expect(core.find('Relatório e RELATORIO e relatorio', 'relatório')).toEqual([
	  [0, 9],
	  [12, 21],
	  [24, 33],
	]);
  });

  it('should not overlap matches', () => {
	expect(core.find('aaaa', 'aa')).toEqual([
	  [0, 2],
	  [2, 4],
	]);
  });

  it('should return no matches when the query is blank', () => {
	expect(core.find('text', '   ')).toEqual([]);
  });

  it('should stop at the limit when there are too many matches', () => {
	expect(core.find('a a a a', 'a', 2)).toHaveLength(2);
  });
});
