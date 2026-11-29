import { expect, it } from 'vitest';
import { letterOf, lettersOf } from './letters';

it('the letter of a title', () => {
	expect(
		['Underworld', 'über', 'Élite', '2 Fast', "'Allo", ' Alien', '…', ''].map(letterOf)
	).toEqual(['U', 'U', 'E', '#', '#', 'A', '#', '#']);
	expect(['鬼滅の刃', '기생충', 'がっこう', 'йога'].map(letterOf)).toEqual(['鬼', '기', 'が', 'Й']);
});

it('parts of a series count under the letter of the first one', () => {
	const list = [
		{ name: 'The Fast', series: 'f' },
		{ name: '2 Fast', series: 'f' },
		{ name: 'Underworld' },
		{ name: 'Vertigo', series: 'v' }
	];
	expect(
		lettersOf(
			list,
			(i) => i.name,
			(i) => i.series
		)
	).toEqual(['T', 'T', 'U', 'V']);
	expect(
		lettersOf(
			list.slice(1),
			(i) => i.name,
			(i) => i.series
		)
	).toEqual(['#', 'U', 'V']);
});
