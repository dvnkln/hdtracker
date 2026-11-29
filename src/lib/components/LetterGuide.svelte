<script lang="ts">
	import { onMount, tick } from 'svelte';

	// Finding one's way in a long A–Z list: the letter one is at, small next to the scroll handle
	// while scrolling fast, large while dragging it. Slow scrolling shows nothing but the handle.
	// Computers have the page's own handle (ScrollThumb); on phones this draws one in place of the
	// browser's bar (which cannot be dragged everywhere) – only while the page is long enough.
	// The posters say their letter with `data-letter`, inside the sections (details) of the page.
	// `content`: what the page shows – when it changes, the letters are taken again.
	let { content }: { content: unknown } = $props();

	const HANDLE = 48;
	const LINGER_MS = 1400;
	// Fast: this many pixels per millisecond; the letter stays a moment longer
	const FAST = 1.5;
	const FAST_LINGER_MS = 700;

	let mouse = $state(false);
	let long = $state(false);
	let shown = $state(false);
	let fast = $state(false);
	let dragging = $state(false);
	let letter = $state('');
	// How far down the page one is (0–1), and how high the bars and a sticking heading are (the
	// handle stays below it: the filter sits in its line, at the same edge). The handle hangs at the
	// bottom bar in a track of fixed length (100svh): the address bar of a phone's browser coming
	// and going does not move it.
	let part = $state(0);
	let bars = $state({ header: 0, nav: 0, heading: 0 });
	// Computer: the middle of the page's own handle
	let thumbMiddle = $state(0);
	let track = $state<HTMLElement>();

	let timer: ReturnType<typeof setTimeout> | undefined;
	let fastTimer: ReturnType<typeof setTimeout> | undefined;

	// Where the rows of posters stand on the page, with the letters in them
	let rows: { top: number; height: number; letters: string[] }[] = [];
	function survey() {
		rows = [];
		for (const el of document.querySelectorAll<HTMLElement>('details[open] [data-letter]')) {
			const box = el.getBoundingClientRect();
			const top = box.top + scrollY;
			const row = rows.at(-1);
			if (row && Math.abs(row.top - top) < 1) row.letters.push(el.dataset.letter!);
			else rows.push({ top, height: box.height, letters: [el.dataset.letter!] });
		}
		update();
	}
	$effect(() => {
		void content;
		tick().then(survey);
	});

	const heightOf = (name: string) =>
		document.querySelector<HTMLElement>(`[data-chrome="${name}"]`)?.offsetHeight ?? 0;
	const scrollRange = () => document.documentElement.scrollHeight - innerHeight;
	function update() {
		const range = scrollRange();
		long = rows.length > 0 && range > innerHeight * 2;
		// Phones: the browser's own bar would stand next to the handle (layout.css)
		document.documentElement.toggleAttribute('data-own-scrollbar', long);
		const heading = document.querySelector<HTMLElement>('details[data-sticky] > summary');
		bars = {
			header: heightOf('header'),
			nav: heightOf('nav'),
			heading: heading?.offsetHeight ?? 0
		};
		part = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
		const thumb = document.querySelector('[data-scroll-thumb]')?.getBoundingClientRect();
		if (thumb) thumbMiddle = thumb.top + thumb.height / 2;
		// The row at the height of the handle – so the first letter at the top, the last at the end.
		// Going down through a row goes through its letters (a wide row holds several).
		const at = scrollY + bars.header + part * (innerHeight - bars.header - bars.nav);
		const row = rows.findLast((r) => r.top <= at) ?? rows[0];
		const inRow = row ? Math.min(0.999, Math.max(0, (at - row.top) / row.height)) : 0;
		letter = row?.letters[Math.floor(inRow * row.letters.length)] ?? '';
	}

	function show() {
		shown = true;
		clearTimeout(timer);
		timer = setTimeout(() => (shown = dragging), LINGER_MS);
	}
	let last = { y: 0, at: 0 };
	function measureSpeed() {
		const at = performance.now();
		const ms = at - last.at;
		if (ms < 30) return;
		const speed = Math.abs(scrollY - last.y) / ms;
		last = { y: scrollY, at };
		// (After a pause the first step says nothing about the speed)
		if (ms > 200 || speed < FAST) return;
		fast = true;
		clearTimeout(fastTimer);
		fastTimer = setTimeout(() => (fast = false), FAST_LINGER_MS);
	}

	onMount(() => {
		mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
		let frame = 0;
		const onScroll = () => {
			measureSpeed();
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(update);
			show();
		};
		// Computer: dragging the page's own handle
		const onDown = (e: PointerEvent) => {
			if (!(e.target as HTMLElement).closest?.('[data-scroll-thumb]')) return;
			dragging = true;
			survey();
		};
		const onUp = () => dragging && release();
		addEventListener('scroll', onScroll, { passive: true });
		addEventListener('resize', survey);
		addEventListener('pointerdown', onDown, true);
		addEventListener('pointerup', onUp, true);
		addEventListener('pointercancel', onUp, true);
		// Sections unfold, filters change, titles come and go
		const watcher = new ResizeObserver(survey);
		watcher.observe(document.body);
		return () => {
			removeEventListener('scroll', onScroll);
			removeEventListener('resize', survey);
			removeEventListener('pointerdown', onDown, true);
			removeEventListener('pointerup', onUp, true);
			removeEventListener('pointercancel', onUp, true);
			watcher.disconnect();
			cancelAnimationFrame(frame);
			clearTimeout(timer);
			clearTimeout(fastTimer);
			document.documentElement.removeAttribute('data-own-scrollbar');
		};
	});

	let grabbed = { y: 0, part: 0 };
	function grab(e: PointerEvent) {
		dragging = true;
		survey();
		grabbed = { y: e.clientY, part };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		e.preventDefault();
	}
	function drag(e: PointerEvent) {
		if (!dragging || !track) return;
		const to = grabbed.part + (e.clientY - grabbed.y) / (track.clientHeight - HANDLE);
		scrollTo({ top: Math.min(1, Math.max(0, to)) * scrollRange(), behavior: 'instant' });
		show();
	}
	function release() {
		dragging = false;
		show();
	}
</script>

{#snippet bubble(place: string)}
	<div
		data-letter-bubble
		aria-hidden="true"
		style:top={mouse ? `${thumbMiddle}px` : '50%'}
		class="pointer-events-none flex -translate-y-1/2 items-center justify-center rounded-full bg-zinc-800 font-semibold text-zinc-100 shadow-md ring-1 shadow-black/40 ring-zinc-700 transition-[opacity,width,height,right] duration-150 {dragging
			? 'size-14 text-2xl'
			: 'size-7 text-sm'} {shown && (dragging || fast) ? '' : 'opacity-0'} {place}"
	>
		{letter}
	</div>
{/snippet}

<!-- Not for screen readers: the headings and titles are what they go by -->
{#if long && letter}
	{#if mouse}
		{@render bubble('fixed right-7 z-[5]')}
	{:else}
		<!-- Below header and navigation (z-10), like everything of the page -->
		<div
			bind:this={track}
			aria-hidden="true"
			class="pointer-events-none fixed right-0 z-[5] w-7"
			style:bottom="{bars.nav + 4}px"
			style:height="calc(100svh - {bars.header + bars.heading + bars.nav + 8}px)"
		>
			<!-- Slim, but the area to grab is wider than what one sees -->
			<div
				data-letter-handle
				role="presentation"
				onpointerdown={grab}
				onpointermove={drag}
				onpointerup={release}
				onpointercancel={release}
				style:top="calc({part} * (100% - {HANDLE}px))"
				style:height="{HANDLE}px"
				class="absolute inset-x-0 flex touch-none justify-end pr-0.5 transition-opacity duration-200 {shown
					? 'pointer-events-auto'
					: 'opacity-0'}"
			>
				<div
					class="rounded-full transition-[width,background-color] duration-150 {dragging
						? 'w-2 bg-zinc-300'
						: 'w-1 bg-zinc-500'}"
				></div>
				{@render bubble(dragging ? 'absolute right-14' : 'absolute right-4')}
			</div>
		</div>
	{/if}
{/if}
