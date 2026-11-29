import { describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../../../tests/helpers';
import { inSeriesOrder, likelyCollections } from './movieSeries';
import { searchCategory } from '../search';
import type { SearchResult } from './types';

const hit = (id: number, title: string, date: string | null, originalTitle: string | null = null) =>
	({ externalId: String(id), title, originalTitle, releaseDate: date }) as SearchResult;
const ids = (hits: SearchResult[]) => hits.map((h) => h.externalId);

describe('inSeriesOrder', () => {
	it('puts the parts together, oldest first, and leaves the rest alone', () => {
		const hits = [
			hit(9, 'Other', '2024-01-01'),
			hit(2, 'U: Awakening', '2012-01-19'),
			hit(1, 'U', '2003-09-19'),
			hit(8, 'U by someone else', '1927-08-20'),
			hit(4, 'U: Announced', null),
			hit(3, 'U: Evolution', '2006-01-12')
		];
		expect(ids(inSeriesOrder(hits, [['1', '2', '3', '4', '99']]))).toEqual([
			'9',
			'1',
			'3',
			'2',
			'4',
			'8'
		]);
		expect(inSeriesOrder(hits, [])).toEqual(hits);
	});

	it('keeps several series apart', () => {
		const hits = [
			hit(1, 'New 2', '2025-01-01'),
			hit(2, 'Old 2', '1992-01-01'),
			hit(3, 'New', '2022-01-01'),
			hit(4, 'Old', '1989-01-01')
		];
		expect(
			ids(
				inSeriesOrder(hits, [
					['2', '4'],
					['1', '3']
				])
			)
		).toEqual(['3', '1', '4', '2']);
	});
});

describe('likelyCollections', () => {
	const names = (hits: SearchResult[], ...found: string[]) =>
		likelyCollections(
			hits,
			found.map((name, id) => ({ id, name }))
		).map((c) => c.name);

	it('takes those named like a hit begins, best hit first, two at most', () => {
		const hits = [
			hit(1, 'The Batman', '2022-01-01'),
			hit(4, 'The Batman: Part II', '2028-01-01'),
			hit(2, 'Batman Begins', '2005-01-01'),
			hit(5, 'Batman Forever', '1995-01-01'),
			hit(3, 'Son of Batman', '2014-01-01'),
			hit(6, 'Son of Batman 2', '2016-01-01')
		];
		expect(
			names(
				hits,
				'Batman Filmreihe',
				'Batman Unlimited Filmreihe',
				'The Batman Filmreihe',
				'Son of Batman Filmreihe'
			)
		).toEqual(['The Batman Filmreihe', 'Batman Filmreihe']);
	});

	it('knows the original title, other languages and other punctuation', () => {
		const pair = (a: SearchResult, b: SearchResult, name: string) => names([a, b], name).length;
		expect(
			pair(
				hit(1, 'Krieg der Sterne', '1977-05-25', 'Star Wars'),
				hit(2, 'Star Wars: Episode I', null),
				'Star Wars Filmreihe'
			)
		).toBe(1);
		expect(
			pair(hit(1, 'Harry Potter 1', null), hit(2, 'Harry Potter 2', null), 'Coleção Harry Potter')
		).toBe(1);
		expect(
			pair(
				hit(1, 'Mission: Impossible', null),
				hit(2, 'Mission: Impossible - Fallout', null),
				'Mission Impossible - Saga'
			)
		).toBe(1);
		expect(names([hit(1, 'Dune', null)], 'Plötzlich Prinzessin Filmreihe', '…')).toEqual([]);
	});
});

describe('a movie search', () => {
	const movie = (id: number, title: string, release_date: string) => ({
		id,
		title,
		original_title: title,
		release_date,
		poster_path: null,
		overview: ''
	});
	const shuffled = {
		results: [
			movie(1, 'Saga', '2003-01-01'),
			movie(3, 'Saga: Three', '2012-01-01'),
			movie(2, 'Saga: Two', '2006-01-01')
		]
	};
	const found = (id: number) => ({ results: [{ id, name: 'Saga Collection' }] });

	it('sorts the parts of a series', async () => {
		const calls = mockFetch({
			'/search/movie': shuffled,
			'/search/collection': found(70),
			'/collection/70': { id: 70, parts: [{ id: 3 }, { id: 2 }, { id: 1 }] }
		});
		expect(ids(await searchCategory('movies', 'saga 0'))).toEqual(['1', '2', '3']);
		expect(calls).toHaveLength(3);
	});

	it("keeps TMDB's order when the series cannot be loaded", async () => {
		mockFetch({ '/search/movie': shuffled, '/search/collection': found(71) });
		expect(ids(await searchCategory('movies', 'saga 1'))).toEqual(['1', '3', '2']);
		// The next time it can: sorted, without asking for the hits again
		const calls = mockFetch({ '/collection/71': { parts: [{ id: 1 }, { id: 2 }, { id: 3 }] } });
		expect(ids(await searchCategory('movies', 'saga 1'))).toEqual(['1', '2', '3']);
		expect(calls).toHaveLength(1);
	});

	it('sorts the other series when one cannot be loaded', async () => {
		mockFetch({
			'/search/movie': {
				results: [
					...shuffled.results,
					movie(8, 'Tale: Two', '2010-01-01'),
					movie(7, 'Tale', '2000-01-01')
				]
			},
			'/search/collection': {
				results: [
					{ id: 75, name: 'Saga Collection' },
					{ id: 76, name: 'Tale Collection' }
				]
			},
			'/collection/76': { parts: [{ id: 7 }, { id: 8 }] }
		});
		expect(ids(await searchCategory('movies', 'saga tale'))).toEqual(['1', '3', '2', '7', '8']);
	});

	it('does not wait for a series that takes too long', async () => {
		mockFetch({ '/search/movie': shuffled, '/search/collection': found(72) });
		const answer = vi.mocked(fetch).getMockImplementation()!;
		vi.mocked(fetch).mockImplementation((input, init) =>
			String(input).includes('/collection/72') ? new Promise(() => {}) : answer(input, init)
		);
		expect(ids(await searchCategory('movies', 'saga 2'))).toEqual(['1', '3', '2']);
	});

	it('asks nothing more than needed', async () => {
		// One hit: nothing to sort. Two, but only one of the series: the series is not loaded.
		let calls = mockFetch({ '/search/movie': { results: [movie(1, 'Saga', '2003-01-01')] } });
		await searchCategory('movies', 'saga 3');
		expect(calls).toHaveLength(1);
		calls = mockFetch({
			'/search/movie': {
				results: [movie(1, 'Saga', '2003-01-01'), movie(2, 'My Saga', '2000-01-01')]
			},
			'/search/collection': found(74)
		});
		expect(ids(await searchCategory('movies', 'my saga'))).toEqual(['1', '2']);
		expect(calls).toHaveLength(2);
	});

	it('still fails when the search itself fails', async () => {
		mockFetch({ '/search/collection': found(73) });
		await expect(searchCategory('movies', 'saga 4')).rejects.toThrow();
	});
});
