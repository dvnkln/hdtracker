import { expect, it } from 'vitest';
import { withSeriesTogether } from './movieOrder';

const movie = (title: string, releaseDate: string | null, series?: string) => ({
	title,
	releaseDate,
	series
});
const order = (...items: ReturnType<typeof movie>[]) =>
	withSeriesTogether(items, (item) => item.series).map((item) => item.title);

it('puts a series together, oldest first, where its oldest part stands', () => {
	expect(
		order(
			movie('2 Fast', '2003-01-01', 'f'),
			movie('Alien', '1979-01-01'),
			movie('The Fast', '2001-01-01', 'f'),
			movie('The Fast: Next', null, 'f'),
			movie('Underworld', '2003-09-19', 'u'),
			movie('Underworld: Awakening', '2012-01-19', 'u'),
			movie('Underworld: Evolution', '2006-01-12', 'u'),
			movie('Unrelated', null)
		)
	).toEqual([
		'Alien',
		'The Fast',
		'2 Fast',
		'The Fast: Next',
		'Underworld',
		'Underworld: Evolution',
		'Underworld: Awakening',
		'Unrelated'
	]);
});

it('keeps A–Z without series, and for parts of the same day', () => {
	expect(order(movie('A', '2020-01-01'), movie('B', '1990-01-01'))).toEqual(['A', 'B']);
	expect(order(movie('A', null, 'x'), movie('B', null, 'x'))).toEqual(['A', 'B']);
});
