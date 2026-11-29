import { TMDB_API_TOKEN } from '$app/env/private';
import { cached, remember } from '../cache';
import { tmdbTrailer, type TmdbVideo } from './trailer';
import { getStreamingLinks, preloadStreamingLinks, type StreamingLinks } from './wikidata';
import { mergeServices } from './streamingServices';
import { inSeriesOrder, likelyCollections, type CollectionHit } from './movieSeries';
import { contentMessages } from '../i18n';
import {
	ProviderError,
	fetchJson,
	missingKey,
	today,
	yearOf,
	type Details,
	type Episode,
	type Fact,
	type ReleaseInfo,
	type SearchResult,
	type ShowDetails
} from './types';

const CACHE_MS = 10 * 60 * 1000;

const BASE = 'https://api.themoviedb.org/3';
const POSTER = 'https://image.tmdb.org/t/p/w342';
const STILL = 'https://image.tmdb.org/t/p/w300';
const BACKDROP = 'https://image.tmdb.org/t/p/w1280';
const LOGO = 'https://image.tmdb.org/t/p/w92';

type TmdbMovie = {
	id: number;
	title: string;
	original_title: string;
	release_date?: string;
	poster_path: string | null;
	overview: string;
};
type TmdbTv = {
	id: number;
	name: string;
	original_name: string;
	first_air_date?: string;
	poster_path: string | null;
	overview: string;
};
type TmdbPage<T> = { results: T[] };

// Calls the TMDB API with the Read Access Token as Bearer header.
function tmdb<T>(path: string, params: Record<string, string>) {
	if (!TMDB_API_TOKEN) throw missingKey('TMDB_API_TOKEN');
	const url = new URL(BASE + path);
	for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
	return fetchJson<T>('TMDB', url, {
		headers: {
			Authorization: `Bearer ${TMDB_API_TOKEN}`,
			Accept: 'application/json'
		}
	});
}

// Videos (trailers) come with the details: in the content language, English and without a
// language – which one is linked decides tmdbTrailer().
const videoLanguages = (language: string) => ({
	include_video_language: `${language.split('-')[0]},en,null`
});

function poster(path: string | null) {
	return path ? POSTER + path : null;
}

function movieToResult(m: TmdbMovie): SearchResult {
	return {
		source: 'tmdb',
		externalId: String(m.id),
		title: m.title,
		originalTitle: m.original_title !== m.title ? m.original_title : null,
		year: yearOf(m.release_date),
		releaseDate: m.release_date || null,
		earlyAccess: false,
		malId: null,
		posterUrl: poster(m.poster_path),
		overview: m.overview || null
	};
}

function tvToResult(s: TmdbTv): SearchResult {
	return {
		source: 'tmdb',
		externalId: String(s.id),
		title: s.name,
		originalTitle: s.original_name !== s.name ? s.original_name : null,
		year: yearOf(s.first_air_date),
		releaseDate: s.first_air_date || null,
		earlyAccess: false,
		malId: null,
		posterUrl: poster(s.poster_path),
		overview: s.overview || null
	};
}

export async function searchMovies(query: string, language: string): Promise<SearchResult[]> {
	const data = await tmdb<TmdbPage<TmdbMovie>>('/search/movie', {
		query,
		language,
		include_adult: 'false'
	});
	return data.results.map(movieToResult);
}

// The order of a series is an extra: a search does not wait longer for it, and without an
// answer TMDB's own order stays – until the next time: each answer is kept by itself, failures
// are not.
const ORDER_MS = 2_000;
const COLLECTION_SEARCH_MS = 30 * 60_000;
// The movies of a collection hardly ever change.
const COLLECTION_MS = 24 * 60 * 60_000;

// The hits of a movie search with the parts of a series together (movieSeries.ts). Costs one
// request, plus one for each series found (TMDB cannot append either to a search).
export async function orderMovies(hits: SearchResult[], query: string, language: string) {
	if (hits.length < 2) return hits;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<SearchResult[]>((resolve) => {
		timer = setTimeout(resolve, ORDER_MS, hits);
	});
	const ordered = seriesOf(hits, query, language).then(
		(series) => inSeriesOrder(hits, series),
		() => hits
	);
	return Promise.race([ordered, late]).finally(() => clearTimeout(timer));
}

async function seriesOf(hits: SearchResult[], query: string, language: string) {
	const found = await cached(
		`tmdb:collections:${language}:${query.toLowerCase()}`,
		COLLECTION_SEARCH_MS,
		() => tmdb<TmdbPage<CollectionHit>>('/search/collection', { query, language })
	);
	// (One that fails does not keep the others from being sorted)
	const loaded = await Promise.allSettled(
		likelyCollections(hits, found.results).map(({ id }) =>
			cached(`tmdb:collection:${id}`, COLLECTION_MS, async () => {
				const { parts } = await tmdb<{ parts: { id: number }[] }>(`/collection/${id}`, {
					language
				});
				return parts.map((part) => String(part.id));
			})
		)
	);
	return loaded.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
}

export async function searchTv(query: string, language: string): Promise<SearchResult[]> {
	const data = await tmdb<TmdbPage<TmdbTv>>('/search/tv', {
		query,
		language,
		include_adult: 'false'
	});
	return data.results.map(tvToResult);
}

// ---- Detail pages (movies and series) ----

type TmdbProvider = { provider_name: string; logo_path: string; display_priority: number };
export type TmdbWatch = {
	results: Record<
		string,
		{ link?: string; flatrate?: TmdbProvider[]; rent?: TmdbProvider[]; buy?: TmdbProvider[] }
	>;
};
type TmdbCommon = {
	genres: { name: string }[];
	vote_average: number;
	vote_count: number;
	backdrop_path: string | null;
	videos?: { results: TmdbVideo[] };
	'watch/providers': TmdbWatch;
	external_ids: { wikidata_id: string | null };
};
export type TmdbMovieFull = TmdbMovie &
	TmdbCommon & {
		runtime: number | null;
		belongs_to_collection?: { id: number } | null;
		release_dates: {
			results: { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }[];
		};
		recommendations: TmdbPage<TmdbMovie>;
	};
type TmdbTvFull = TmdbTv &
	TmdbCommon & {
		status: string;
		number_of_seasons: number;
		number_of_episodes: number;
		episode_run_time: number[];
		networks: { name: string }[];
		recommendations: TmdbPage<TmdbTv>;
	};

// Link for one provider logo: direct link (from Wikidata) > search on the service > TMDB page.
function providerUrl(name: string, title: string, links: StreamingLinks, fallback: string) {
	const n = name.toLowerCase();
	const q = encodeURIComponent(title);
	if (n.startsWith('netflix')) return links.netflix ?? `https://www.netflix.com/search?q=${q}`;
	if (n.includes('disney')) return links.disney ?? fallback; // Disney+ has no search URL
	if (n.includes('amazon') || n.includes('prime video')) {
		return links.prime ?? `https://www.primevideo.com/search?phrase=${q}`;
	}
	if (n.startsWith('apple tv')) return links.apple ?? `https://tv.apple.com/search?term=${q}`;
	if (n.includes('google play')) return `https://play.google.com/store/search?q=${q}&c=movies`;
	if (n === 'youtube') return `https://www.youtube.com/results?search_query=${q}`;
	if (n.includes('crunchyroll')) return `https://www.crunchyroll.com/search?q=${q}`;
	return fallback;
}

export function hasOffers(data: TmdbWatch | null | undefined, region: string) {
	const r = data?.results[region] ?? {};
	return !!(r.flatrate?.length || r.rent?.length || r.buy?.length);
}

// Streaming offers for one region, sorted like on JustWatch.
export async function watchFor(
	data: TmdbWatch,
	region: string,
	title: string,
	wikidataId: string | null
): Promise<Details['watch']> {
	const r = data.results[region] ?? {};
	const links = hasOffers(data, region) ? await getStreamingLinks(wikidataId) : {};
	const fallback = r.link ?? 'https://www.justwatch.com';

	// Plans and channels of one service become one logo; the link goes to the service itself.
	const list = (providers?: TmdbProvider[]) =>
		mergeServices(
			[...(providers ?? [])]
				.sort((a, b) => a.display_priority - b.display_priority)
				.map((p) => ({ name: p.provider_name, logoUrl: LOGO + p.logo_path }))
		).map((p) => ({ ...p, url: providerUrl(p.name, title, links, fallback) }));
	return { link: r.link ?? null, flatrate: list(r.flatrate), rent: list(r.rent), buy: list(r.buy) };
}

function common(data: TmdbCommon, language: string) {
	return {
		sourceLabel: 'TMDB' as const,
		backdropUrl: data.backdrop_path ? BACKDROP + data.backdrop_path : null,
		trailerUrl: tmdbTrailer(data.videos?.results, language),
		genres: data.genres.map((g) => g.name),
		rating: data.vote_count > 0 ? Math.round(data.vote_average * 10) / 10 : null,
		format: null,
		links: []
	};
}

type TmdbReleaseDates = TmdbMovieFull['release_dates'];

// Release types: 2/3 = cinema, 4 = digital, 5 = disc. Takes the earliest of each in the region.
function regionalDates(releaseDates: TmdbReleaseDates, region: string) {
	const dates = releaseDates.results.find((r) => r.iso_3166_1 === region)?.release_dates ?? [];
	const earliest = (types: number[]) =>
		dates
			.filter((d) => types.includes(d.type))
			.map((d) => d.release_date.slice(0, 10))
			.sort()[0] as string | undefined;
	return { cinema: earliest([2, 3]), home: earliest([4, 5]) };
}

// A movie as the app keeps it: out once it could be seen in the region – in cinemas or at home,
// whichever came first. Without dates for the region: the general release date of TMDB (often
// the premiere in its own country or at a festival). The year stays the general one – a movie
// "from 2025" stays one, even if it starts here in 2026.
// For old movies TMDB often lists only a re-release in the region (a 4K disc, back in cinemas):
// a date in the region more than a year after the general one is such a re-release, not the
// start – the general date counts then.
// Also gives the two dates in the region, for the dashboard and the detail page.
export function movieInRegion(m: TmdbMovieFull, region: string) {
	const { cinema, home } = regionalDates(m.release_dates, region);
	const regional = [cinema, home].filter((d) => d !== undefined).sort()[0];
	const general = movieToResult(m);
	const reRelease =
		!!regional && !!general.releaseDate && regional > yearLater(general.releaseDate);
	const item: SearchResult =
		regional && !reRelease ? { ...general, releaseDate: regional } : general;
	return { item, cinema, home };
}

// YYYY-MM-DD one year on
function yearLater(date: string) {
	return `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;
}

// ---- One movie with everything the app needs ----

// Release dates and the detail page come from a single request per movie.
function loadMovie(id: string, language: string) {
	return cached(`tmdb:movie:${id}:${language}`, CACHE_MS, () =>
		tmdb<TmdbMovieFull>(`/movie/${id}`, {
			language,
			...videoLanguages(language),
			append_to_response: 'release_dates,watch/providers,recommendations,external_ids,videos'
		})
	);
}

// Movie metadata and its release dates in the region (for the dashboard).
export async function getMovieReleases(id: string, language: string, region: string) {
	const m = await loadMovie(id, language);
	const { item, cinema, home } = movieInRegion(m, region);
	const info: ReleaseInfo = { item, events: [] };
	const event = (kind: 'cinema' | 'home' | 'release', date: string | null) =>
		info.events.push({ kind, date, season: null, episode: null });
	if (cinema) event('cinema', cinema);
	if (home) event('home', home);
	// No dates for the region: fall back to the general release date (or "no date yet").
	if (!cinema && !home) event('release', m.release_date || null);
	return info;
}

export async function getMovieInfo(id: string, language: string, region: string): Promise<Details> {
	const m = await loadMovie(id, language);
	const { item, cinema, home } = movieInRegion(m, region);
	const facts: Fact[] = [];
	if (cinema) facts.push({ key: 'cinema', value: cinema, isDate: true });
	if (home) facts.push({ key: 'home', value: home, isDate: true });

	return {
		...common(m, language),
		item,
		externalUrl: `https://www.themoviedb.org/movie/${m.id}`,
		runtime: m.runtime || null,
		series: m.belongs_to_collection ? String(m.belongs_to_collection.id) : undefined,
		seasonCount: null,
		episodeCount: null,
		episodeRuntime: null,
		facts,
		watch: await watchFor(m['watch/providers'], region, m.title, m.external_ids.wikidata_id),
		similar: m.recommendations.results.slice(0, 12).map(movieToResult)
	};
}

// ---- One series with everything the app needs ----

type TmdbEpisode = {
	episode_number: number;
	name: string;
	air_date: string | null;
	overview: string;
	still_path: string | null;
	runtime: number | null;
};
type TmdbSeason = {
	season_number: number;
	name: string;
	air_date: string | null;
	episodes: TmdbEpisode[];
};
type TmdbTvWithSeasons = TmdbTvFull & {
	seasons: { season_number: number }[];
	[key: `season/${number}`]: TmdbSeason | undefined;
};

// TMDB allows 20 extra parts per request (append_to_response).
const PARTS_PER_REQUEST = 20;
const TV_PARTS = ['watch/providers', 'recommendations', 'external_ids', 'videos'];

// The detail page and all seasons with their episodes. The first request asks for the parts
// of the detail page plus seasons 0–15 (seasons that do not exist are simply left out), so
// almost every series needs a single request; longer ones get the rest in batches of 20.
function loadTv(id: string, language: string) {
	return cached(`tmdb:tv:${id}:${language}`, CACHE_MS, async () => {
		const seasonPart = (n: number) => `season/${n}`;
		const guessed = Array.from({ length: PARTS_PER_REQUEST - TV_PARTS.length }, (_, n) => n);
		const show = await tmdb<TmdbTvWithSeasons>(`/tv/${id}`, {
			language,
			...videoLanguages(language),
			append_to_response: [...TV_PARTS, ...guessed.map(seasonPart)].join(',')
		});
		const numbers = show.seasons.map((s) => s.season_number);
		const loaded = new Map<number, TmdbSeason>();
		for (const n of numbers) {
			const season = show[`season/${n}`];
			if (season) loaded.set(n, season);
		}

		const missing = numbers.filter((n) => !loaded.has(n) && !guessed.includes(n));
		for (let i = 0; i < missing.length; i += PARTS_PER_REQUEST) {
			const batch = missing.slice(i, i + PARTS_PER_REQUEST);
			const data = await tmdb<TmdbTvWithSeasons>(`/tv/${id}`, {
				language,
				append_to_response: batch.map(seasonPart).join(',')
			});
			for (const n of batch) {
				const season = data[`season/${n}`];
				if (season) loaded.set(n, season);
			}
		}
		// In the order TMDB lists the seasons
		const seasons = numbers.map((n) => loaded.get(n)).filter((s) => s !== undefined);
		return { show, seasons };
	});
}

export async function getTvInfo(id: string, language: string, region: string): Promise<Details> {
	const { show: s } = await loadTv(id, language);
	const facts: Fact[] = [];
	if (s.networks.length) {
		facts.push({ key: 'network', value: s.networks.map((n) => n.name).join(', ') });
	}
	facts.push({ key: 'episodes', value: String(s.number_of_episodes) });

	return {
		...common(s, language),
		item: tvToResult(s),
		externalUrl: `https://www.themoviedb.org/tv/${s.id}`,
		runtime: null,
		seasonCount: s.number_of_seasons,
		episodeCount: null,
		episodeRuntime: s.episode_run_time[0] ?? null,
		facts,
		watch: await watchFor(s['watch/providers'], region, s.name, s.external_ids.wikidata_id),
		similar: s.recommendations.results.slice(0, 12).map(tvToResult)
	};
}

// Series details with all seasons and episodes.
export async function getTvDetails(id: string, language: string): Promise<ShowDetails> {
	const { show: first, seasons } = await loadTv(id, language);
	const now = today();
	const regular = seasons.filter((s) => s.season_number > 0);
	const specials = seasons.filter((s) => s.season_number === 0);

	return {
		item: tvToResult(first),
		ended: first.status === 'Ended' || first.status === 'Canceled',
		externalUrl: `https://www.themoviedb.org/tv/${first.id}`,
		episodeRuntime: null,
		// Regular seasons first, specials at the bottom.
		seasons: [...regular, ...specials].map((s) => ({
			number: s.season_number,
			name:
				s.season_number === 0
					? contentMessages().episodes.specials
					: s.name || contentMessages().episodes.season(s.season_number),
			special: s.season_number === 0,
			airDate: s.air_date || null,
			episodes: s.episodes.map((e) => toEpisode(e, now))
		}))
	};
}

function toEpisode(e: TmdbEpisode, now: string): Episode {
	return {
		number: e.episode_number,
		title: e.name || null,
		airDate: e.air_date || null,
		aired: !!e.air_date && e.air_date <= now,
		overview: e.overview || null,
		stillUrl: e.still_path ? STILL + e.still_path : null,
		runtime: e.runtime || null
	};
}

// ---- Anime: single seasons of a show ----

type TmdbTvSeasons = TmdbTv & {
	external_ids?: { wikidata_id: string | null };
	[key: `season/${number}`]: TmdbSeason | undefined;
	[key: `season/${number}/watch/providers`]: TmdbWatch | undefined;
};
export type TvSeason = { episodes: Episode[]; watch: TmdbWatch | null };

// What anime take from TMDB (see animeEpisodes.ts): the episodes of the given seasons and,
// for the seasons in `offersFor`, where they can be streamed – TMDB knows that per season, and
// seasons of one show are often on different services. Everything is asked for with as few
// requests as TMDB's limit of 20 parts allows: one for almost every anime. Seasons TMDB does
// not have are simply missing in the answer.
type SeasonRequest = { seasons: number[]; offersFor: number[] };
const sortedNumbers = (numbers: number[]) => [...new Set(numbers)].sort((a, b) => a - b);
function seasonRequest(id: string, request: SeasonRequest, language: string) {
	const wanted = sortedNumbers(request.seasons);
	const offers = sortedNumbers(request.offersFor).filter((n) => wanted.includes(n));
	const key = `tmdb:tvseasons:${id}:${wanted.join('.')}:${offers.join('.')}:${language}`;
	return { wanted, offers, key };
}

async function fetchTvSeasons(id: string, wanted: number[], offers: number[], language: string) {
	const parts = [
		'external_ids',
		...wanted.map((n) => `season/${n}`),
		...offers.map((n) => `season/${n}/watch/providers`)
	];
	const answer: Partial<TmdbTvSeasons> = {};
	for (let i = 0; i < parts.length; i += PARTS_PER_REQUEST) {
		const append_to_response = parts.slice(i, i + PARTS_PER_REQUEST).join(',');
		Object.assign(answer, await tmdb<TmdbTvSeasons>(`/tv/${id}`, { language, append_to_response }));
	}
	const now = today();
	const found = new Map<number, TvSeason>();
	for (const n of wanted) {
		const season = answer[`season/${n}`];
		if (!season) continue;
		found.set(n, {
			episodes: season.episodes.map((e) => toEpisode(e, now)),
			watch: answer[`season/${n}/watch/providers`] ?? null
		});
	}
	return {
		name: answer.name ?? '',
		wikidataId: answer.external_ids?.wikidata_id ?? null,
		seasons: found
	};
}

export function getTvSeasons(id: string, seasons: number[], offersFor: number[], language: string) {
	const { wanted, offers, key } = seasonRequest(id, { seasons, offersFor }, language);
	return cached(key, CACHE_MS, () => fetchTvSeasons(id, wanted, offers, language));
}

// Background refresh: several anime that are seasons of the same show (see animeEpisodes.ts)
// are served by one request for all their seasons; each of their getTvSeasons() calls then
// finds the answer in the cache.
export async function preloadTvSeasons(id: string, requests: SeasonRequest[], language: string) {
	const all = seasonRequest(
		id,
		{
			seasons: requests.flatMap((r) => r.seasons),
			offersFor: requests.flatMap((r) => r.offersFor)
		},
		language
	);
	const show = await fetchTvSeasons(id, all.wanted, all.offers, language);
	for (const request of requests) {
		remember(seasonRequest(id, request, language).key, CACHE_MS, show);
	}
	return show;
}

// Background refresh: loads the given movies and series (one request each – TMDB has no
// request for several titles) and then looks up the direct links to streaming services for all
// of them with a single request to Wikidata. The following get…() calls for these titles are
// answered from the cache. Titles that cannot be loaded are left to fail on their own, except
// for "too many requests" from TMDB, which stops the batch.
export async function preloadTmdb(
	titles: { category: string; externalId: string }[],
	language: string,
	region: string
) {
	const wikidataIds: (string | null)[] = [];
	for (const { category, externalId } of titles) {
		try {
			const data =
				category === 'movies'
					? await loadMovie(externalId, language)
					: (await loadTv(externalId, language)).show;
			if (hasOffers(data['watch/providers'], region))
				wikidataIds.push(data.external_ids.wikidata_id);
		} catch (err) {
			if (err instanceof ProviderError && err.status === 429) throw err;
		}
	}
	// The links are an extra: Wikidata failing (or slowing down) must not stop the titles
	await preloadStreamingLinks(wikidataIds).catch((err) =>
		console.error('Looking up streaming links at once failed', err)
	);
}

// ---- Choices for the settings page ----

const DAY_MS = 24 * 60 * 60 * 1000;

// Country codes TMDB has streaming offers for, e.g. ["DE", "US", ...].
export function getWatchRegions(): Promise<string[]> {
	return cached('tmdb:regions', DAY_MS, async () => {
		const data = await tmdb<{ results: { iso_3166_1: string }[] }>('/watch/providers/regions', {});
		return data.results.map((r) => r.iso_3166_1);
	});
}

// Languages TMDB has translations for, e.g. ["de-DE", "en-US", ...].
export function getContentLanguages(): Promise<string[]> {
	// async, so a missing token becomes a rejected promise instead of an exception
	return cached('tmdb:languages', DAY_MS, async () =>
		tmdb<string[]>('/configuration/primary_translations', {})
	);
}
