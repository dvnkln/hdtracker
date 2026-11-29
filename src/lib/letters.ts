// The letter a title stands under in A–Z, as the library sorts it (German rules): "Ä" counts as
// "A", digits and signs – which come first – as "#". Letters of other scripts stay what they are
// (taking them apart would turn "が" into "か" and "Й" into "И").
export function letterOf(title: string) {
	const whole = [...title.trim().normalize('NFC')][0] ?? '';
	const base = [...whole.normalize('NFD')][0] ?? '';
	const first = (/\p{Script=Latin}/u.test(base) ? base : whole).toUpperCase();
	return /\p{L}/u.test(first) ? first : '#';
}

// The letters of a list. Parts of one movie series stand together where the first of them
// belongs (withSeriesTogether), so they all count under its letter.
export function lettersOf<T>(
	items: T[],
	nameOf: (item: T) => string,
	seriesOf: (item: T) => string | undefined
) {
	const letters: string[] = [];
	items.forEach((item, i) => {
		const series = seriesOf(item);
		const sameAsBefore = i > 0 && series !== undefined && series === seriesOf(items[i - 1]);
		letters.push(sameAsBefore ? letters[i - 1] : letterOf(nameOf(item)));
	});
	return letters;
}
