import { and, count, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import { hasEpisodes, type Category } from '#lib/status.js';
import { getDb } from './db';
import { getImage } from './images';
import {
	deleteDetailsOfHiddenAreas,
	endedShowIds,
	saveDetails,
	storedDetails
} from './itemDetails';
import { announce, newSeasons } from './announcements';
import { libraryItems, releases, trackings, watchedEpisodes } from './db/schema';
import { getDetails } from './details';
import { airedEpisodes, getShowDetails } from './episodes';
import { serverMessages } from './i18n';
import type { Title } from './library';
import type { Status } from '#lib/status.js';
import { MAPPING_VERSION, animeTitlesEnabled, ensureAnimeMapping } from './animeMapping';
import { ANIME_PER_REQUEST, getAnimeReleases, preloadAnime } from './providers/anilist';
import { GAMES_PER_REQUEST, getGameReleases, preloadGames } from './providers/igdb';
import { preloadAnimeTexts } from './providers/animeEpisodes';
import { getMovieReleases, getTvDetails, preloadTmdb } from './providers/tmdb';
import {
	ProviderError,
	runInBackground,
	type ReleaseEvent,
	type ReleaseInfo
} from './providers/types';
import { getSetting, setSettings, shownCategories } from './settings';

// Episodes are kept from this many days ago on (the dashboard shows the last 4 weeks).
const KEEP_DAYS = 60;

function daysAgo(days: number) {
	const d = new Date();
	d.setDate(d.getDate() - days);
	return d.toLocaleDateString('sv-SE');
}

// Series: aired and upcoming episodes of the regular seasons. A season without any episode
// dates (announced) becomes one event for its first episode, with the season date if known.
async function getSeriesReleases(id: string, language: string): Promise<ReleaseInfo> {
	const details = await getTvDetails(id, language);
	const since = daysAgo(KEEP_DAYS);
	const events: ReleaseEvent[] = [];
	for (const season of details.seasons.filter((s) => !s.special)) {
		const dated = season.episodes.filter((e) => e.airDate);
		if (dated.length === 0) {
			if (!season.airDate || season.airDate >= since) {
				events.push({ kind: 'episode', date: season.airDate, season: season.number, episode: 1 });
			}
			continue;
		}
		for (const e of dated) {
			if (e.airDate! >= since) {
				events.push({ kind: 'episode', date: e.airDate, season: season.number, episode: e.number });
			}
		}
	}
	return { item: details.item, events };
}

function fetchReleases(category: Category, externalId: string): Promise<ReleaseInfo> {
	const language = getSetting('language');
	switch (category) {
		case 'movies':
			return getMovieReleases(externalId, language, getSetting('region'));
		case 'series':
			return getSeriesReleases(externalId, language);
		case 'anime':
			return getAnimeReleases(externalId);
		case 'games':
			return getGameReleases(externalId);
	}
}

// Loads everything about one library item and stores it: title and poster, release dates
// (dashboard), all details of its detail page and the images shown there. After this, the
// item's pages open without asking the API.
export async function refreshItem(item: Title) {
	const { item: fresh, events } = await fetchReleases(item.category, item.externalId);
	const info = await getDetails(item.category, item.externalId);
	const show = hasEpisodes(item.category)
		? await getShowDetails(item.category, item.externalId)
		: null;

	// What was stored until now – to find out what is new (announcements.ts)
	const before = storedDetails(item.id);
	const saved = getDb().transaction((tx) => {
		const updated = tx
			.update(libraryItems)
			.set({
				title: fresh.title,
				originalTitle: fresh.originalTitle,
				year: fresh.year,
				releaseDate: fresh.releaseDate,
				earlyAccess: fresh.earlyAccess,
				malId: fresh.malId,
				posterUrl: fresh.posterUrl,
				overview: fresh.overview,
				metadataUpdatedAt: new Date(),
				sourceMissingSince: null
			})
			.where(eq(libraryItems.id, item.id))
			.run();
		// Removed from the library meanwhile (e.g. library cleared while loading): nothing to save.
		if (updated.changes === 0) return false;
		tx.delete(releases).where(eq(releases.itemId, item.id)).run();
		if (events.length) {
			tx.insert(releases)
				.values(events.map((e) => ({ ...e, itemId: item.id })))
				.run();
		}
		return true;
	});
	if (!saved) return;
	saveDetails(item.id, info, show);

	// A new season that became known: told, and an anime one added. Must not fail the refresh.
	// If adding a new anime season fails (AniList not reachable), the links stored before are
	// kept, so the next refresh still finds it new and tries again.
	const news = newSeasons(item.category, before, info, show);
	try {
		const added = await announce(item.id, news);
		if (added.length > 0) refreshPending();
	} catch (err) {
		console.error(`Could not announce what is new about ${item.category} ${item.externalId}`, err);
		if (news.some((n) => n.kind === 'sequel')) {
			saveDetails(item.id, { ...info, anime: before?.info.anime }, show);
		}
	}

	// Keep the images at the top of the detail page in the image store and fresh. Episode
	// images and the posters of similar titles take a lot of space and are further down the
	// page: they are loaded when somebody looks at them. A missing image must not make the
	// whole refresh fail.
	const images = [
		fresh.posterUrl,
		info.backdropUrl,
		...(info.watch ? [...info.watch.flatrate, ...info.watch.rent, ...info.watch.buy] : []).map(
			(p) => p.logoUrl
		)
	];
	await Promise.all(
		[...new Set(images)].filter((url) => url !== null).map((url) => getImage(url).catch(() => null))
	);
}

const isNotFound = (err: unknown) => err instanceof ProviderError && err.status === 404;

// Like refreshItem, but a title the data source no longer knows is not an error: it is marked
// (see `sourceMissingSince`), keeps what is stored and is only asked for again once a month.
// Returns false in that case.
export async function refreshOrMarkMissing(item: Title) {
	try {
		await refreshItem(item);
		return true;
	} catch (err) {
		if (!isNotFound(err)) throw err;
		const now = new Date();
		getDb()
			.update(libraryItems)
			.set({ metadataUpdatedAt: now, sourceMissingSince: item.sourceMissingSince ?? now })
			.where(eq(libraryItems.id, item.id))
			.run();
		console.warn(
			`${item.category}/${item.externalId} (${item.title}) is no longer known to its source`
		);
		return false;
	}
}

type Source = Title['source'];
const SOURCES: Source[] = ['tmdb', 'igdb', 'anilist'];

// Per service only one refresh runs at a time (queue, nightly task, "Run now"), so together
// they never exceed that service's rate limit. Different services work in parallel.
const locks: Record<Source, Promise<unknown>> = {
	tmdb: Promise.resolve(),
	igdb: Promise.resolve(),
	anilist: Promise.resolve()
};
function exclusive<T>(source: Source, work: () => Promise<T>): Promise<T> {
	const run = locks[source].then(() => runInBackground(work));
	locks[source] = run.catch(() => {});
	return run;
}

// Refreshes one item in the background, e.g. when its detail page shows an older stored copy.
// Never twice at the same time for one item; waits its turn behind other work for the service.
const refreshing = new Set<number>();
export function refreshSoon(item: Title) {
	if (refreshing.has(item.id)) return;
	// Missing at its source: asked again once a month only (see isDue)
	if (item.sourceMissingSince && !isDue(item, 'planned', false, Date.now())) return;
	refreshing.add(item.id);
	exclusive(item.source, () => refreshOrMarkMissing(item))
		.catch((err) => console.error(`Refreshing ${item.category}/${item.externalId} failed`, err))
		.finally(() => refreshing.delete(item.id));
}

const isRateLimited = (err: unknown) => err instanceof ProviderError && err.status === 429;

// A finished series imported without single episodes: tick the aired episodes once – for
// every state of the title that is "completed" and has no episode ticked. Only what had aired
// on the day it became "completed": a season that came later was not watched with it (this
// also runs when the library is loaded again, e.g. after changing the content language).
async function tickAllEpisodesIfImported(item: Title) {
	if (item.category !== 'series') return;
	const db = getDb();
	const untouched = () =>
		db
			.select({ id: trackings.id, since: trackings.statusChangedAt })
			.from(trackings)
			.where(and(eq(trackings.itemId, item.id), eq(trackings.status, 'completed')))
			.all()
			.filter(
				({ id }) =>
					!db.select().from(watchedEpisodes).where(eq(watchedEpisodes.trackingId, id)).get()
			);
	if (untouched().length === 0) return;
	const details = await getShowDetails('series', item.externalId);
	const airedOn = (season: number, episode: number) =>
		details.seasons.find((s) => s.number === season)?.episodes.find((e) => e.number === episode)
			?.airDate ?? null;
	// Asked again: a state may have been removed or changed while loading.
	for (const { id, since } of untouched()) {
		const day = since.toLocaleDateString('sv-SE');
		for (const e of airedEpisodes(details)) {
			const date = airedOn(e.season, e.episode);
			if (date && date > day) continue;
			db.insert(watchedEpisodes)
				.values({ trackingId: id, season: e.season, episode: e.episode })
				.onConflictDoNothing()
				.run();
		}
	}
}

// AniList and IGDB answer for many titles at once: the background refresh asks for a whole
// batch with one request, the items are then refreshed from that answer. TMDB has no such
// request, its items are loaded one by one – but their direct links to streaming services
// (Wikidata) are looked up for the whole batch at once.
const idsOf = (items: Title[]) => items.map((item) => item.externalId);
const BATCH: Record<Source, { size: number; preload: (items: Title[]) => Promise<void> }> = {
	tmdb: {
		size: 25,
		preload: (items) => preloadTmdb(items, getSetting('language'), getSetting('region'))
	},
	igdb: { size: GAMES_PER_REQUEST, preload: (items) => preloadGames(idsOf(items)) },
	// The anime from AniList, then what TMDB knows about their episodes: one request per show
	anilist: {
		size: ANIME_PER_REQUEST,
		preload: async (items) => {
			await preloadAnime(idsOf(items));
			await preloadAnimeTexts(idsOf(items));
		}
	}
};

// Refreshes a batch of items of one service. Returns the items that failed; `stopped` means
// the service still answered "too many requests" after waiting, so the rest was not tried.
export async function refreshBatch(source: Source, batch: Title[]) {
	const failed: Title[] = [];
	// Anime take their episode titles from TMDB; the list that says where must be there first.
	if (source === 'anilist') await ensureAnimeMapping();
	try {
		await BATCH[source].preload(batch);
	} catch (err) {
		if (isRateLimited(err)) return { failed: batch, stopped: true };
		// Otherwise every item simply asks for itself below.
		console.error(`Loading ${batch.length} ${source} items at once failed`, err);
	}
	for (const [index, item] of batch.entries()) {
		try {
			if (!item.metadataUpdatedAt) await tickAllEpisodesIfImported(item);
			await refreshOrMarkMissing(item);
		} catch (err) {
			console.error(`Refreshing ${item.category}/${item.externalId} failed`, err);
			if (isRateLimited(err)) return { failed: [...failed, ...batch.slice(index)], stopped: true };
			failed.push(item);
		}
	}
	return { failed, stopped: false };
}

// ---- Queue: items whose details were never loaded (just added or imported) ----

const queued: Record<Source, boolean> = { tmdb: false, igdb: false, anilist: false };

// Loads all items without details: one worker per service, the services in parallel. Called
// after adding or importing and at startup, so an interrupted run (restart) simply continues.
// Items that fail are skipped for this run; the nightly task tries them again.
export function refreshPending() {
	for (const source of SOURCES) {
		if (queued[source]) continue;
		queued[source] = true;
		exclusive(source, async () => {
			queued[source] = false;
			const failed: number[] = [];
			for (;;) {
				const batch = getDb()
					.select()
					.from(libraryItems)
					.where(
						and(
							eq(libraryItems.source, source),
							inArray(libraryItems.category, shownCategories()),
							isNull(libraryItems.metadataUpdatedAt),
							failed.length ? notInArray(libraryItems.id, failed) : undefined
						)
					)
					.orderBy(libraryItems.id)
					.limit(BATCH[source].size)
					.all();
				if (batch.length === 0) break;
				const result = await refreshBatch(source, batch);
				failed.push(...result.failed.map((item) => item.id));
				// Still too many requests after waiting: pause, continue with the next trigger.
				if (result.stopped) break;
			}
		}).catch((err) => console.error(`Loading details (${source}) failed`, err));
	}
}

// Called at startup. The first time the list for anime episode titles is there (after an
// update to a version that has them, or one that reads the list differently), the anime
// already in the library are loaded again, so they get their titles at once instead of with
// their next regular refresh.
export async function prepareAnimeTitles() {
	const current = () => getSetting('animeMappingVersion') === MAPPING_VERSION;
	if (current() || !animeTitlesEnabled()) return;
	const anime = eq(libraryItems.category, 'anime');
	if (!getDb().select({ id: libraryItems.id }).from(libraryItems).where(anime).limit(1).get())
		return;
	await ensureAnimeMapping();
	if (!current()) return;
	getDb().update(libraryItems).set({ metadataUpdatedAt: null }).where(anime).run();
	refreshPending();
}

// Raised whenever the stored details get something new that should not wait for each title's
// regular refresh (which may be a month away): 1 = trailer links, 2 = stores and platforms of games,
// 3 = one logo per streaming service, 4 = AniList's direct links on the logos of anime,
// 5 = channels without their service left out, 6 = the same for names with a space at the end,
// 7 = what an anime is and what it belongs with (series in the library), 8 = movies: out once
// out in the region, 9 = movies: the series they are part of.
export const DETAILS_VERSION = '9';

// Called at startup. After an update that changes what is stored about a title, the whole
// library is loaded again once – in the background, with the usual pauses, like after
// changing the content language. A new installation has nothing to load again.
// A version that only concerns some areas reloads only those – when coming from the version
// right before it; from older ones everything.
const ONLY_AREAS: Record<string, Category[]> = { '9': ['movies'] };

export function prepareStoredDetails() {
	const from = getSetting('detailsVersion');
	if (from === DETAILS_VERSION) return;
	const only =
		Number(from) === Number(DETAILS_VERSION) - 1 ? ONLY_AREAS[DETAILS_VERSION] : undefined;
	const which = only ? inArray(libraryItems.category, only) : undefined;
	const any = getDb()
		.select({ id: libraryItems.id })
		.from(libraryItems)
		.where(which)
		.limit(1)
		.get();
	if (any) {
		getDb().update(libraryItems).set({ metadataUpdatedAt: null }).where(which).run();
		refreshPending();
	}
	setSettings({ detailsVersion: DETAILS_VERSION });
}

// How many items still wait for their details, and roughly how long that takes (seconds).
export function pendingStatus() {
	const rows = getDb()
		.select({ source: libraryItems.source, n: count() })
		.from(libraryItems)
		.where(
			and(isNull(libraryItems.metadataUpdatedAt), inArray(libraryItems.category, shownCategories()))
		)
		.groupBy(libraryItems.source)
		.all();
	const perItem: Record<Title['source'], number> = { tmdb: 0.6, igdb: 0.4, anilist: 0.6 };
	return {
		pending: rows.reduce((sum, r) => sum + r.n, 0),
		// The services load in parallel, so the slowest one decides.
		seconds: Math.ceil(Math.max(0, ...rows.map((r) => r.n * perItem[r.source])))
	};
}

// How often the nightly task refreshes an item. Whatever is finished hardly changes, so the
// data sources are asked less often for it. A watched series may get a new season, so it
// stays nightly – unless it has ended or was cancelled, then a weekly look is enough.
// Dropped items are still refreshed once a month: nothing stored may get older than the six
// months TMDB allows.
const HOUR = 60 * 60 * 1000;
const WEEKLY: Category[] = ['movies', 'games', 'anime'];
export function isDue(item: Title, status: Status, ended: boolean, now: number) {
	if (!item.metadataUpdatedAt) return true;
	const age = now - item.metadataUpdatedAt.getTime();
	// Dropped, or no longer known to the data source: a look once a month is enough.
	if (status === 'dropped' || item.sourceMissingSince) return age >= 30 * 24 * HOUR;
	// A few hours short of a week, so a run at the same time of day counts as "a week later".
	if (status === 'completed' && (ended || WEEKLY.includes(item.category)))
		return age >= 7 * 24 * HOUR - 6 * HOUR;
	return true;
}

// A title can have several states (people tracking it on their own). For the rhythm of the
// refresh the one that needs the freshest data counts: anything still open beats "completed",
// which beats "dropped".
const NEED: Record<Status, number> = { active: 2, planned: 2, paused: 2, completed: 1, dropped: 0 };
export function busiestStatus() {
	const byItem = new Map<number, Status>();
	for (const { itemId, status } of getDb()
		.select({ itemId: trackings.itemId, status: trackings.status })
		.from(trackings)
		.all()) {
		const known = byItem.get(itemId);
		if (!known || NEED[status] > NEED[known]) byItem.set(itemId, status);
	}
	return byItem;
}

// Background task "metadata": refreshes the items of all shown areas that are due (see isDue);
// batch after batch per service, the services in parallel.
export async function refreshAll() {
	deleteDetailsOfHiddenAreas();
	const now = Date.now();
	const ended = endedShowIds();
	const status = busiestStatus();
	const items = getDb()
		.select()
		.from(libraryItems)
		.where(inArray(libraryItems.category, shownCategories()))
		.all()
		.filter((item) => isDue(item, status.get(item.id) ?? 'dropped', ended.has(item.id), now));
	const failedPerSource = await Promise.all(
		SOURCES.map((source) =>
			exclusive(source, async () => {
				const mine = items.filter((i) => i.source === source);
				let failed = 0;
				for (let i = 0; i < mine.length; i += BATCH[source].size) {
					const result = await refreshBatch(source, mine.slice(i, i + BATCH[source].size));
					failed += result.failed.length;
					if (result.stopped) return failed + Math.max(0, mine.length - i - BATCH[source].size);
				}
				return failed;
			})
		)
	);
	const failed = failedPerSource.reduce((a, b) => a + b, 0);
	if (failed) throw new Error(serverMessages().maintenance.refreshFailed(failed, items.length));
}
