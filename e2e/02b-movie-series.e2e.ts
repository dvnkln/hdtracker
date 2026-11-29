import { expect, test } from '@playwright/test';
import { addTitle, loginOk, sheet } from './helpers';

// TMDB lists the parts of a series in no order of its own: the search and the library show them
// in order of release (here neither A–Z nor the order of the answer).
test('the parts of a movie series stand in order of release', async ({ page }) => {
	const inOrder = ['Night Tale', 'Night Tale: Evolution', 'Night Tale: Awakening'];
	const parts = page.locator('main li').filter({ hasText: 'Night Tale' });
	const names = () => parts.locator('p.font-medium').allInnerTexts();

	await loginOk(page);
	await page.goto('/movies?q=Night%20Tale');
	await expect.poll(names).toEqual(inOrder);

	for (const title of inOrder.slice(1)) await addTitle(page, 'movies', title, 'Planned');
	await page.goto('/movies?q=Night%20Tale');
	await parts.first().getByRole('button').click();
	await sheet(page).getByRole('button', { name: 'Planned', exact: true }).click();
	await expect(sheet(page)).toHaveCount(0);
	// (The series is stored with the details, which load right after adding)
	await expect
		.poll(async () => {
			await page.goto('/movies');
			return names();
		})
		.toEqual(inOrder);

	for (const title of [...inOrder].reverse()) {
		await parts.filter({ hasText: title }).first().getByRole('button').click();
		await sheet(page).getByRole('button', { name: 'Remove from library' }).click();
		await sheet(page).getByRole('button', { name: 'Really remove from library?' }).click();
		await expect(sheet(page)).toHaveCount(0);
	}
	await expect(parts).toHaveCount(0);
});
