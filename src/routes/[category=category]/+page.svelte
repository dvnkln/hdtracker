<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/env';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import LetterGuide from '#lib/components/LetterGuide.svelte';
	import { lettersOf } from '#lib/letters.js';
	import LibraryFilter from '#lib/components/LibraryFilter.svelte';
	import { known, offered, passes, releaseOf } from '#lib/libraryFilter.js';
	import { FunnelX, Joystick, Origami, Popcorn, SearchX, Sofa } from '@lucide/svelte';
	import { CATEGORIES } from '#lib/categories.js';
	import { COLLAPSED_STATUSES, statusesFor, type Status } from '#lib/status.js';
	import { m, statusLabel } from '#lib/i18n/index.svelte.js';
	import { NOTHING, pickAll, pickGroup, pickOne, pickRange } from '#lib/selection.js';
	import { sharingFor } from '#lib/sharing.js';
	import { toast } from '#lib/toasts.svelte.js';
	import { withSeriesTogether } from '#lib/movieOrder.js';
	import { titles } from '#lib/titles.svelte.js';
	import Notice from '#lib/components/Notice.svelte';
	import PeopleSheet from '#lib/components/PeopleSheet.svelte';
	import PosterCard from '#lib/components/PosterCard.svelte';
	import { BUTTON_PRIMARY } from '#lib/components/SubmitButton.svelte';
	import ItemSheet, { type SheetItem } from '#lib/components/ItemSheet.svelte';
	import SeriesSheet, {
		animeInfo,
		seriesLine,
		type Series
	} from '#lib/components/SeriesSheet.svelte';
	import {
		currentPart,
		facePart,
		groupAnime,
		libraryEntries,
		type AnimeEntry,
		type AnimeFacts
	} from '#lib/animeSeries.js';
	import { STATUS_ICONS } from '#lib/statusIcons.js';
	import { ChevronRight, UserPlus, X } from '@lucide/svelte';
	import { STICKY_SUMMARY, backToFolded, markStuck } from '#lib/stickySections.js';

	import type { Person } from '#lib/avatar.js';

	let { data, form } = $props();

	let cat = $derived(CATEGORIES[data.category]);
	let label = $derived(m.categories[data.category]);

	// The filter (who tracks along, release, streaming service, store, platform, genre – rules in
	// libraryFilter.ts). Which filters are on stands in the address (?f=…), so a reload and the
	// way back keep them; nothing is stored. Changing them does not ask the server: everything is
	// on the page.
	// (Taken again on every page change: an app left open past midnight moves on with it.)
	const dateNow = () => new Date().toLocaleDateString('sv-SE');
	let today = $state(dateNow());
	let filterable = $derived(
		data.library.map((item) => ({
			...item,
			people: data.together[item.id] ?? [],
			release: releaseOf(item, today),
			services: data.facts[item.id]?.services ?? [],
			stores: data.facts[item.id]?.stores ?? [],
			platforms: data.facts[item.id]?.platforms ?? [],
			genres: data.facts[item.id]?.genres ?? []
		}))
	);
	let offer = $derived(offered(filterable));
	// (Read from the address bar itself where there is one: `page.url` does not follow
	// replaceState(), so coming back from a title it would no longer name the filters.)
	const inAddress = () => (browser ? new URL(location.href) : page.url).searchParams.getAll('f');
	let wanted = $state<string[]>(untrack(inAddress));
	// (This page stays when one goes from one area to another: read the address again then.)
	afterNavigate(({ shallow, type }) => {
		today = dateNow();
		if (shallow && type === 'goto') return;

		return (wanted = inAddress());
	});

	let filters = $derived(known(wanted, offer));
	let shown = $derived(filterable.filter((item) => passes(item, filters)));
	let canFilter = $derived(
		[
			offer.people,
			offer.releases,
			offer.services,
			offer.stores,
			offer.platforms,
			offer.genres
		].some((group) => group.length > 0)
	);
	function setFilters(keys: string[]) {
		wanted = keys;
		const url = new URL(location.href);
		url.searchParams.delete('f');
		for (const key of keys) url.searchParams.append('f', key);
		goto(url, { shallow: true, replace: true, state: page.state });
	}

	// What one poster of the library stands for: a title, or a stack of anime that belong to one
	// series (`ids`: all titles in it – for selecting)
	type LibraryTitle = (typeof data.library)[number] & { anime?: AnimeFacts };
	type Poster =
		| { kind: 'single'; key: string; ids: number[]; item: LibraryTitle; tag: string | null }
		| {
				kind: 'stack';
				key: string;
				ids: number[];
				series: Extract<AnimeEntry<LibraryTitle>, { kind: 'series' }>;
				face: LibraryTitle;
				name: string;
				status: Status;
				people: Person[];
		  };
	const onePoster = (item: LibraryTitle, tag: string | null = null): Poster => ({
		kind: 'single',
		key: `t${item.id}`,
		ids: [item.id],
		item,
		tag
	});
	const formatLabel = (item: LibraryTitle) => {
		const format = item.anime?.format;
		return format ? (m.animeSeries.formats[format] ?? format) : null;
	};
	const posterName = (p: Poster) =>
		p.kind === 'single' ? titles(data.category, p.item).main : p.name;
	// Who tracks along on a stack: everybody of any of its titles, once
	// Who tracks along on several titles: `all` – on every one of them, `some` – on only some
	function peopleOf(ids: number[]) {
		const count = new Map<number, { person: Person; n: number }>();
		for (const id of ids) {
			for (const person of data.together[id] ?? []) {
				const seen = count.get(person.id);
				count.set(person.id, { person, n: (seen?.n ?? 0) + 1 });
			}
		}
		const list = [...count.values()];
		return {
			all: list.filter((c) => c.n === ids.length).map((c) => c.person),
			some: list.filter((c) => c.n < ids.length).map((c) => c.person)
		};
	}
	// Anime: series as stacks (the rules are in libraryEntries, src/lib/animeSeries.ts)
	let animeLibrary = $derived(
		data.category === 'anime'
			? libraryEntries(shown.map((item) => ({ ...item, anime: data.anime[item.id] })))
			: []
	);
	function postersOf(status: Status, items: LibraryTitle[]): Poster[] {
		if (data.category !== 'anime') return items.map((item) => onePoster(item));
		return animeLibrary
			.filter((entry) => entry.status === status)
			.map((entry): Poster => {
				if (entry.kind === 'single')
					return onePoster(entry.hit, entry.tagged ? formatLabel(entry.hit) : null);
				const parts = [...entry.series.seasons, ...entry.series.movies, ...entry.series.extras];
				const ids = parts.map((part) => part.id);
				return {
					kind: 'stack',
					key: `s${status}-${entry.named.id}`,
					ids,
					series: entry.series,
					face: entry.face,
					name: titles('anime', entry.named).main,
					status,
					// On the poster only who shares all of it – the seasons, if it holds any (they belong
					// together); who shares only some shows in its window
					people: peopleOf(
						entry.series.seasons.length ? entry.series.seasons.map((part) => part.id) : ids
					).all
				};
			})
			.sort((a, b) => posterName(a).localeCompare(posterName(b), 'de', { sensitivity: 'base' }));
	}

	// Library grouped by status, in section order; empty sections are skipped.
	let sections = $derived(
		statusesFor(data.category)
			.map((status) => {
				// (Movies: the parts of a series together, in order of release)
				const items = withSeriesTogether(
					shown.filter((i) => i.status === status),
					(i) => data.facts[i.id]?.series
				);
				const posters = postersOf(status, items);
				const letters = lettersOf(posters, posterName, (p) =>
					p.kind === 'single' ? data.facts[p.item.id]?.series : undefined
				);
				return { status, items, posters, letters };
			})
			.filter((s) => s.posters.length > 0)
	);

	// Item shown in the bottom sheet (null = closed)
	let selected = $state<SheetItem | null>(null);

	// Anime search: entries of one series become one poster (src/lib/animeSeries.ts). The open
	// series is found again in the current results, so its list shows a status as soon as it is set.
	let animeEntries = $derived(data.category === 'anime' ? groupAnime(data.results) : []);
	let seriesKey = $state<string | null>(null);
	let openSeries = $derived(
		(animeEntries.find((e) => e.kind === 'series' && e.cover.externalId === seriesKey) as
			Series | undefined) ?? null
	);
	// The same for a stack of the library: found again by the part tapped last – a new status can
	// move that part's stack to another section, and the window stays open. If that part was
	// removed: the stack in the same section that holds what the window showed.
	let stackOf = $state<{ part: number; status: Status; ids: number[] } | null>(null);
	let openStack = $derived.by(() => {
		if (!stackOf) return null;
		const { part, status, ids } = stackOf;
		const stacks = sections
			.flatMap((s) => s.posters)
			.filter((p): p is Extract<Poster, { kind: 'stack' }> => p.kind === 'stack');
		return (
			stacks.find((p) => p.ids.includes(part)) ??
			stacks.find((p) => p.status === status && p.ids.some((id) => ids.includes(id))) ??
			null
		);
	});
	// Bell and inviting for all seasons of the open stack's series (only seasons belong together)
	let seriesInviting = $state(false);
	let seasonControls = $derived.by(() => {
		const list = (openStack?.series.seasons ?? []) as LibraryTitle[];
		if (list.length === 0) return null;
		const ids = list.map((season) => season.id);
		const on = list.filter((season) => season.notify).length;
		return {
			ids,
			notify:
				on === list.length ? ('on' as const) : on === 0 ? ('off' as const) : ('some' as const),
			together: peopleOf(ids).all,
			partly: peopleOf(ids).some,
			waiting: ids.some((id) => Object.keys(data.pending[id] ?? {}).length > 0),
			canInvite: data.people.length > 0
		};
	});
	// The part a series poster shows (poster, year, status): the one the user is on – what they
	// watch, the next one planned, the latest one watched; none if no part is tracked
	function seriesFace(series: Series) {
		const now = currentPart(series);
		return now?.status
			? facePart([...series.seasons, ...series.movies, ...series.extras], now.status)
			: null;
	}

	// Selecting several titles to invite somebody to all of them at once. Only offered while
	// there is somebody to invite.
	let selecting = $state(false);
	let choosingWho = $state(false);
	// Sections the user folded or unfolded (those not listed are as they come: watched and
	// dropped folded). What is folded away is not selected by Ctrl+A or a Shift+click.
	let folded = $state<Partial<Record<Status, boolean>>>({});
	// Only one section: nothing to switch between – no arrow, always open (also "watched", which
	// otherwise starts folded)
	let single = $derived(sections.length === 1);
	const isOpen = (status: Status) =>
		single || !(folded[status] ?? COLLAPSED_STATUSES.includes(status));
	// The browser reports folding a moment after it happened (the "toggle" event comes later).
	// Before selecting by what is visible, ask the sections themselves how they stand.
	function folding(status: Status, section: HTMLDetailsElement) {
		if (single) return;
		folded[status] = !section.open;
		backToFolded(section);
	}
	$effect(() => {
		void sections;
		markStuck();
	});
	function readFolded() {
		for (const el of document.querySelectorAll<HTMLDetailsElement>('details[data-status]')) {
			const status = el.dataset.status as Status;
			if (isOpen(status) !== el.open) folded[status] = !el.open;
		}
	}
	// The posters one can see, in reading order
	let visibleIds = $derived(
		sections.filter((s) => isOpen(s.status)).flatMap((s) => s.posters.flatMap((p) => p.ids))
	);

	// Holding a poster (phone), a right click or Ctrl+click (computer) starts selecting with that
	// title; from then on every tap adds or takes away. A Shift+click adds everything from the
	// poster chosen last up to this one. With nothing left selected it is over.
	// (The rules of picking – anchor, range, what stays – are in selection.ts.)
	let selection = $state.raw(NOTHING);
	let chosen = $derived(selection.chosen);
	function select(next: typeof selection) {
		selection = next;
		selecting = next.chosen.length > 0;
		if (!selecting) stopSelecting();
	}
	// A stack counts as one: all its titles at once
	const pick = (ids: number[], range = false) => {
		if (range) readFolded();
		if (!range)
			return select(ids.length === 1 ? pickOne(selection, ids[0]) : pickGroup(selection, ids));
		const next = pickRange(selection, visibleIds, ids[0]);
		select({ ...next, chosen: [...new Set([...next.chosen, ...ids])] });
	};
	let canSelect = $derived(data.people.length > 0);

	// The window of the tapped title also holds its bell and tracking together – for titles of
	// the library, always from the current data
	let current = $derived(
		selected ? data.library.find((item) => item.externalId === selected?.externalId) : undefined
	);
	function stopSelecting() {
		selecting = false;
		selection = NOTHING;
		choosingWho = false;
	}
	// The invitations went out: say so in passing, e.g. "3 invitations sent to Mia"
	function invited(answer: { invited: number; already: number; to: number }) {
		stopSelecting();
		const name = data.people.find((person) => person.id === answer.to)?.name ?? '';
		toast(
			m.share.sent(answer.invited, name) +
				(answer.already ? ` ${m.share.sentAlready(answer.already)}` : '')
		);
	}

	// The search was asked again (after a change of status) and its source failed: the hits of
	// the last time stay, the reason comes as a short message at the top
	$effect(() => {
		if (data.warning) toast(data.warning, { kind: 'error' });
	});

	// Phones: 3 posters per row; larger screens: as many as fit (at least ~10rem wide each).
	const gridClass = 'grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]';

	const EMPTY_ICONS = { movies: Popcorn, series: Sofa, anime: Origami, games: Joystick };
</script>

<svelte:head><title>{label} · hdtracker</title></svelte:head>
<svelte:window
	onscroll={() => markStuck()}
	onresize={() => markStuck()}
	onkeydown={(e) => {
		if (e.key === 'Escape' && selecting && !choosingWho) stopSelecting();
		// Ctrl+A selects the posters – unless something is typed (there it selects the text)
		// or a window is open
		const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
		if (
			e.key.toLowerCase() === 'a' &&
			(e.ctrlKey || e.metaKey) &&
			canSelect &&
			!data.q &&
			!typing &&
			!document.querySelector('dialog[open]')
		) {
			e.preventDefault();
			readFolded();
			select(pickAll(visibleIds));
		}
	}}
/>

<main class="app-width p-4" style:--accent={cat.accent}>
	<!-- The area is shown in the bottom navigation and the search field; heading only for screen readers -->
	<h1 class="sr-only">{label}</h1>

	{#if data.q}
		<!-- Search results -->
		<div class="mt-2 flex items-center justify-between text-sm">
			<span class="text-zinc-400">
				{#if !data.error && data.results.length}{m.library.results(
						data.category === 'anime' ? animeEntries.length : data.results.length,
						data.q
					)}{/if}
			</span>
			<a href="/{data.category}" class="text-(--accent) hover:underline">{m.library.toLibrary}</a>
		</div>

		{#if data.error}
			<Notice kind="warning" class="mt-4">{data.error}</Notice>
		{:else if data.results.length === 0}
			<EmptyState icon={SearchX} title={m.library.noResults} text={m.library.noResultsHint} />
		{:else}
			<ul class="mt-2 {gridClass}">
				{#if data.category === 'anime'}
					{#each animeEntries as entry (entry.kind === 'single' ? entry.hit.externalId : `series-${entry.cover.externalId}`)}
						<li>
							{#if entry.kind === 'single'}
								<PosterCard
									title={titles('anime', entry.hit).main}
									year={entry.hit.year}
									info={entry.hit.anime ? [animeInfo(entry.hit)] : undefined}
									posterUrl={entry.hit.posterUrl}
									badge={entry.hit.status ? statusLabel('anime', entry.hit.status) : null}
									onclick={() => (selected = entry.hit)}
								/>
							{:else}
								{@const face = seriesFace(entry)}
								<PosterCard
									title={titles('anime', entry.cover).main}
									year={entry.from}
									info={[seriesLine(entry, face)]}
									stack
									posterUrl={(face ?? entry.cover).posterUrl}
									badge={face?.status ? statusLabel('anime', face.status) : null}
									onclick={() => (seriesKey = entry.cover.externalId)}
								/>
							{/if}
						</li>
					{/each}
				{:else}
					{#each data.results as item (item.externalId)}
						<li>
							<PosterCard
								title={titles(data.category, item).main}
								year={item.year}
								earlyAccess={item.earlyAccess}
								posterUrl={item.posterUrl}
								badge={item.status ? statusLabel(data.category, item.status) : null}
								onclick={() => (selected = item)}
							/>
						</li>
					{/each}
				{/if}
			</ul>
		{/if}
	{:else if data.library.length === 0}
		<!-- A pictogram of its own per area – not the icon of the navigation below again -->
		<EmptyState
			icon={EMPTY_ICONS[data.category]}
			title={m.library.emptyTitle[data.category]}
			text={m.library.emptyHint}
			tinted
		/>
	{:else}
		{#if form?.error}<Notice kind="warning" class="mb-3">{form.error}</Notice>{/if}
		<!-- (The box the funnel sits in: at the right edge, in the line of the first heading) -->
		<div class="relative">
			{#if canFilter}
				<!-- Sticks while the library scrolls, like the headings: a box of no height, the
				     funnel hangs at its right edge. It sticks where it already stands (the padding of
				     the page below the header; 17 px = 16 px of padding plus the pixel --header-h is short
				     of the header), so it never moves before sticking -->
				<div class="sticky top-[calc(var(--header-h)+17px)] z-[3] h-0">
					<LibraryFilter
						{offer}
						items={filterable}
						chosen={filters}
						left={shown.length}
						onchange={setFilters}
					/>
				</div>
			{/if}
			{#if sections.length === 0}
				<EmptyState
					icon={FunnelX}
					title={m.library.filter.noneTitle}
					text={m.library.filter.noneHint}
					size="small"
				/>
			{/if}
			<!-- Library, one collapsible section per status -->
			{#each sections as section (section.status)}
				{@const Icon = STATUS_ICONS[section.status]}
				<details
					class="group first-of-type:-mt-[17px]"
					open={isOpen(section.status)}
					data-status={section.status}
					data-sticky
					ontoggle={(e) => folding(section.status, e.currentTarget)}
				>
					<!-- Sticks below the header while its titles scroll by (see stickySections.ts) -->
					<summary
						class="{STICKY_SUMMARY} {single ? 'cursor-default' : 'cursor-pointer'}"
						onclick={(e) => single && e.preventDefault()}
					>
						{#if !single}
							<ChevronRight
								size={18}
								class="text-zinc-500 transition group-open:rotate-90 group-hover/summary:text-zinc-200"
							/>
						{/if}
						<Icon size={18} class="text-(--accent)" />
						<h2 class="text-lg font-semibold">{statusLabel(data.category, section.status)}</h2>
					</summary>
					<ul class="mt-3 {gridClass}">
						{#each section.posters as poster, i (poster.key)}
							<li data-letter={section.letters[i]}>
								{#if poster.kind === 'single'}
									{@const item = poster.item}
									<PosterCard
										title={titles(data.category, item).main}
										year={item.year}
										earlyAccess={item.earlyAccess}
										posterUrl={item.posterUrl}
										tag={poster.tag}
										loading={item.metadataUpdatedAt === null}
										people={data.together[item.id]}
										selected={selecting ? chosen.includes(item.id) : undefined}
										onclick={() => (selecting ? pick(poster.ids) : (selected = item))}
										onselect={canSelect ? (range) => pick(poster.ids, range) : undefined}
									/>
								{:else}
									<PosterCard
										title={poster.name}
										year={poster.face.year}
										info={[seriesLine(poster.series, poster.face)]}
										stack
										posterUrl={poster.face.posterUrl}
										people={poster.people}
										selected={selecting ? poster.ids.every((id) => chosen.includes(id)) : undefined}
										onclick={() =>
											selecting
												? pick(poster.ids)
												: (stackOf = {
														part: poster.face.id,
														status: poster.status,
														ids: poster.ids
													})}
										onselect={canSelect ? (range) => pick(poster.ids, range) : undefined}
									/>
								{/if}
							</li>
						{/each}
					</ul>
				</details>
			{/each}
		</div>
	{/if}

	{#if !data.q}<LetterGuide content={sections} />{/if}

	<!-- The parts of an anime series; a part opens the status window on top of it -->
	<SeriesSheet
		series={openSeries ?? openStack?.series ?? null}
		name={openStack?.name}
		seasons={seasonControls}
		oninvite={() => (seriesInviting = true)}
		face={openSeries ? seriesFace(openSeries) : openStack?.face}
		onpick={(hit) => {
			selected = hit;
			if (stackOf && openStack && 'id' in hit) {
				stackOf = { part: hit.id as number, status: openStack.status, ids: openStack.ids };
			}
		}}
		onclose={() => {
			seriesKey = null;
			stackOf = null;
		}}
	/>

	{#if seasonControls}
		<PeopleSheet
			open={seriesInviting}
			people={data.people}
			ids={seasonControls.ids}
			onclose={() => (seriesInviting = false)}
			ondone={(answer) => {
				seriesInviting = false;
				invited(answer);
			}}
		/>
	{/if}

	<ItemSheet
		category={data.category}
		item={selected}
		onclose={() => (selected = null)}
		notify={current ? current.notify : null}
		sharing={current
			? sharingFor(data.people, data.together[current.id], data.pending[current.id])
			: null}
	/>

	{#if selecting}
		<!-- Above the navigation: how many are selected, and what to do with them -->
		<div class="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-10 px-4 pb-2">
			<div
				class="ui-card mx-auto flex max-w-md items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-900 p-2 pl-4 shadow-xl shadow-black/50"
			>
				<button
					type="button"
					onclick={stopSelecting}
					aria-label={m.share.endSelection}
					title={m.share.endSelection}
					class="-ml-2 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
				>
					<X size={18} />
				</button>
				<span class="min-w-0 flex-1 truncate text-sm font-medium"
					>{m.share.selected(chosen.length)}</span
				>
				<button
					type="button"
					disabled={chosen.length === 0}
					onclick={() => (choosingWho = true)}
					class="{BUTTON_PRIMARY} px-3 py-1.5 text-sm"
				>
					<UserPlus size={16} />{m.share.inviteSelected}
				</button>
			</div>
		</div>
		<PeopleSheet
			open={choosingWho}
			people={data.people}
			ids={chosen}
			onclose={() => (choosingWho = false)}
			ondone={invited}
		/>
	{/if}
</main>
