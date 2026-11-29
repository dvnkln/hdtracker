import { expect, test } from '@playwright/test';
import { loginOk } from './helpers';

// A long library on a phone: its own scroll handle, with the letter while scrolling fast and
// while dragging it.
test.use({ viewport: { width: 412, height: 400 }, isMobile: true, hasTouch: true });

test('the letter one is at while scrolling fast and while dragging the handle', async ({
	page
}) => {
	await loginOk(page);
	await page.goto('/movies');
	await expect(page.locator('main [data-letter="T"]').first()).toBeAttached();
	// A library as long as it takes: the posters stand further apart for this test
	await page.addStyleTag({ content: 'main details ul { min-height: 1500px }' });
	const handle = page.locator('[data-letter-handle]');
	const bubble = page.locator('[data-letter-bubble]');

	// Slowly: the handle, without the letter
	await page.evaluate(() => scrollTo(0, 60));
	await expect(handle).toHaveCSS('opacity', '1');
	await expect(bubble).toHaveCSS('opacity', '0');

	// Fast: the letter as well – and it goes away again. (Steps so large that even a slow machine
	// is fast enough; looked at while scrolling, so nothing depends on how long it stays.)
	const seen = await page.evaluate(async () => {
		const bubble = document.querySelector('[data-letter-bubble]')!;
		for (let i = 0; i < 200; i++) {
			scrollTo(0, i % 2 ? 900 : 300);
			await new Promise((done) => setTimeout(done, 40));
			if (Number(getComputedStyle(bubble).opacity) > 0.5) return bubble.textContent!.trim();
		}
		return null;
	});
	expect(seen).toMatch(/^[FT]$/);
	await expect(bubble).toHaveCSS('opacity', '0');

	// Back at the top, the handle keeps clear of the filter in the line of the heading
	await page.evaluate(() => scrollTo(0, 5));
	await expect(handle).toHaveCSS('opacity', '1');
	const heading = (await page.locator('main summary').first().boundingBox())!;
	expect((await handle.boundingBox())!.y).toBeGreaterThanOrEqual(heading.y + heading.height);

	// Dragging it goes through the page, down and back up
	await page.evaluate(() => scrollTo(0, 400));
	// (It moves there with the next frame: wait until it stands still, or the mouse misses it)
	let box = { x: 0, y: -1, width: 0, height: 0 };
	await expect
		.poll(async () => {
			const before = box.y;
			box = (await handle.boundingBox())!;
			return box.y === before;
		})
		.toBe(true);
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.evaluate(() => scrollBy(0, 1));
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + 20);
	// Large: it is really held (small also shows after scrolling fast)
	await expect(bubble).toHaveCSS('width', '56px');
	await expect(bubble).toHaveCSS('opacity', '1');
	// (The browser hands on a move with its next frame: wait until it has arrived)
	const scrolled = () => page.evaluate(() => scrollY);
	await expect.poll(scrolled).toBeGreaterThan(500);
	const down = await scrolled();
	await page.mouse.move(x, y - 10);
	await expect.poll(scrolled).toBeLessThan(down);
	await page.mouse.up();
	await expect(bubble).toHaveCSS('opacity', '0');

	// A short page (the search) has none and keeps the browser's own bar
	await page.goto('/movies?q=Alpha');
	await expect(page.getByText(/result/i).first()).toBeVisible();
	await expect(handle).toHaveCount(0);
	await expect(page.locator('html[data-own-scrollbar]')).toHaveCount(0);
});
