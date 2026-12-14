import { expect, test } from '@playwright/test';

const runId = Date.now();

function uniqueEmail(): string {
	return `e2e-${runId}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function register(page: import('@playwright/test').Page, email: string) {
	await page.goto('/register');
	await page.locator('input[name="name"]').fill('Testeur');
	await page.locator('input[name="email"]').fill(email);
	await page.locator('input[name="password"]').fill('motdepasse123');
	await page.getByRole('button', { name: 'Créer mon compte' }).click();
	await expect(page.getByRole('link', { name: 'Tous les fichiers' })).toBeVisible();
	// Attendre l’hydratation : les boutons d’import n’existent qu’après le chargement du JS.
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('button', { name: 'Nouveau dossier' })).toBeEnabled();
}

async function importFile(page: import('@playwright/test').Page, name: string, content: string) {
	const chooserPromise = page.waitForEvent('filechooser');
	await page.getByText('Importer des fichiers', { exact: true }).click();
	const chooser = await chooserPromise;
	await chooser.setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(content) });
	await expect(page.getByText(name, { exact: true })).toBeVisible();
}

test('inscription, import de fichiers puis suppression multiple', async ({ page }) => {
	await register(page, uniqueEmail());

	const chooserPromise = page.waitForEvent('filechooser');
	await page.getByText('Importer des fichiers', { exact: true }).click();
	const chooser = await chooserPromise;
	await chooser.setFiles([
		{ name: 'alpha.txt', mimeType: 'text/plain', buffer: Buffer.from('alpha') },
		{ name: 'beta.txt', mimeType: 'text/plain', buffer: Buffer.from('beta') },
		{ name: 'gamma.txt', mimeType: 'text/plain', buffer: Buffer.from('gamma') }
	]);

	await expect(page.getByText('alpha.txt', { exact: true })).toBeVisible();
	await expect(page.getByText('gamma.txt', { exact: true })).toBeVisible();

	// Création d'un dossier manuel.
	await page.getByRole('button', { name: 'Nouveau dossier' }).click();
	await page.getByPlaceholder('Nom du dossier').fill('Archives');
	await page.getByRole('button', { name: 'Créer' }).click();
	await expect(page.getByText('Archives', { exact: true })).toBeVisible();

	// Sélection multiple puis suppression.
	await page.getByLabel('Tout sélectionner').check();
	await expect(page.getByText('4 éléments sélectionnés')).toBeVisible();
	await page.getByRole('button', { name: 'Supprimer' }).click();

	const dialog = page.getByRole('dialog');
	await expect(dialog).toContainText('3 fichier(s) et 1 dossier(s)');
	await dialog.getByRole('button', { name: 'Supprimer' }).click();

	await expect(page.getByText('Ce dossier est vide')).toBeVisible();
	await expect(page.getByText('alpha.txt')).toHaveCount(0);
});

test('lien de partage ouvert sans session', async ({ page, browser }) => {
	await register(page, uniqueEmail());
	await importFile(page, 'partage.txt', 'contenu partagé');

	await page.getByRole('button', { name: 'Partager partage.txt', exact: true }).click();
	const linkInput = page.getByRole('dialog').locator('input[readonly]');
	await expect(linkInput).toHaveValue(/\/s\//);
	const shareUrl = await linkInput.inputValue();
	await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();

	// Session anonyme : aucun cookie.
	const anonymous = await browser.newContext();
	const publicPage = await anonymous.newPage();
	await publicPage.goto(shareUrl);

	await expect(publicPage.getByRole('heading', { name: 'partage.txt' })).toBeVisible();

	const downloadPromise = publicPage.waitForEvent('download');
	await publicPage.getByRole('link', { name: 'Télécharger' }).click();
	const download = await downloadPromise;
	expect(download.suggestedFilename()).toBe('partage.txt');

	await anonymous.close();
});
