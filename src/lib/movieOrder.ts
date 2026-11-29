// Movies of one series (a TMDB collection) stand together in the library and on the streaming
// page, in order of release (no date = last) – where the oldest of them stands in A–Z.
// `items` come in A–Z; everything else keeps its place.
export function withSeriesTogether<T extends { releaseDate: string | null }>(
	items: T[],
	seriesOf: (item: T) => string | undefined
): T[] {
	const series = new Map<string, T[]>();
	for (const item of items) {
		const key = seriesOf(item);
		if (key) series.set(key, [...(series.get(key) ?? []), item]);
	}
	const date = (item: T) => item.releaseDate ?? '9999';
	for (const parts of series.values()) parts.sort((a, b) => date(a).localeCompare(date(b)));
	return items.flatMap((item) => {
		const key = seriesOf(item);
		if (!key) return [item];
		const parts = series.get(key)!;
		return parts[0] === item ? parts : [];
	});
}
