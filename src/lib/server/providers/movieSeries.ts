import type { SearchResult } from './types';

// Movie search: TMDB sorts its hits by its own relevance, which shuffles the parts of a series
// (Underworld: 2003, 2012, 2006, 2016, 2009). Here its parts come together, in order of release.

// What the order needs to know of a TMDB collection (its name in a search, then its movies).
export type CollectionHit = { id: number; name: string };

// How many collections of a search are looked at (one request each).
const MAX_COLLECTIONS = 2;

const words = (text: string) =>
	text
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter((w) => w !== '');

const startsWith = (title: string[], name: string[]) =>
	name.length > 0 && name.length <= title.length && name.every((w, i) => w === title[i]);

// The collections worth a request: those whose name at least two hits begin with (with one there
// is nothing to sort), best hit first.
// TMDB adds a word for "series" in the language of the content ("Underworld Filmreihe",
// "Coleção Harry Potter"), so the name also counts without its last or its first word.
export function likelyCollections<T extends CollectionHit>(hits: SearchResult[], found: T[]): T[] {
	const titles = hits.map((h) => [words(h.title), words(h.originalTitle ?? '')]);
	const rank = (collection: CollectionHit) => {
		const name = words(collection.name);
		const names = [name, name.slice(0, -1), name.slice(1)];
		const named = titles.flatMap((variants, i) =>
			variants.some((title) => names.some((n) => startsWith(title, n))) ? [i] : []
		);
		return named.length < 2 ? -1 : named[0];
	};
	return found
		.map((collection) => ({ collection, rank: rank(collection) }))
		.filter((c) => c.rank >= 0)
		.sort((a, b) => a.rank - b.rank)
		.slice(0, MAX_COLLECTIONS)
		.map((c) => c.collection);
}

// Puts the parts of each series together where its best placed part stands, oldest first (no
// date = last). Everything else keeps its order. `series`: the TMDB IDs of each series' movies.
export function inSeriesOrder(hits: SearchResult[], series: string[][]): SearchResult[] {
	const done = new Set<SearchResult>();
	const ordered: SearchResult[] = [];
	for (const hit of hits) {
		if (done.has(hit)) continue;
		const ids = series.find((s) => s.includes(hit.externalId));
		const parts = ids
			? hits
					.filter((h) => !done.has(h) && ids.includes(h.externalId))
					.sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
			: [hit];
		for (const part of parts) done.add(part);
		ordered.push(...parts);
	}
	return ordered;
}

const dateOf = (hit: SearchResult) => hit.releaseDate ?? '9999';
