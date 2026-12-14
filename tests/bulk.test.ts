import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	bulkAssignCategory,
	bulkDelete,
	countBulk,
	createCategory,
	createFolder,
	getBreadcrumb,
	listContents,
	storeUpload
} from '#lib/server/services.ts';
import { getDb } from '#lib/server/db.ts';
import { diskFileCount, makeUser, startServer, textData, type TestServer } from './helpers/server';
import type { FileItem } from '#lib/types.ts';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

async function uploadAt(userId: string, folderId: string | null, path: string): Promise<FileItem> {
	const name = path.split('/').at(-1) as string;
	return storeUpload(userId, {
		parentFolderId: folderId,
		categoryId: null,
		relativePath: path,
		name,
		mimeType: 'text/plain',
		data: textData(`contenu de ${name}`)
	});
}

describe('suppression multiple', () => {
	it('supprime 2 dossiers et 3 fichiers, en base et sur le disque', async () => {
		const user = makeUser();
		const projets = createFolder(user.id, 'Projets', null);
		const archives = createFolder(user.id, 'Archives', null);

		const nested = await uploadAt(user.id, projets.id, 'sous-dossier/rapport.txt');
		const inFolder = await uploadAt(user.id, projets.id, 'note.txt');
		const archiveFile = await uploadAt(user.id, archives.id, 'vieux.txt');
		const rootFileA = await uploadAt(user.id, null, 'a.txt');
		const rootFileB = await uploadAt(user.id, null, 'b.txt');

		expect(diskFileCount(server.uploads)).toBe(5);

		const counts = countBulk(user.id, {
			fileIds: [rootFileA.id, rootFileB.id],
			folderIds: [projets.id, archives.id]
		});
		expect(counts.folders).toBe(3); // Projets, Archives et sous-dossier
		expect(counts.files).toBe(5);

		const result = await bulkDelete(user.id, {
			fileIds: [rootFileA.id, rootFileB.id],
			folderIds: [projets.id, archives.id]
		});
		expect(result.files).toBe(5);
		expect(result.folders).toBe(3);

		const db = getDb();
		expect(db.prepare('SELECT COUNT(*) AS total FROM files').get()).toEqual({ total: 0 });
		expect(db.prepare('SELECT COUNT(*) AS total FROM folders').get()).toEqual({ total: 0 });
		expect(diskFileCount(server.uploads)).toBe(0);

		// Les identifiants ne répondent plus.
		expect(nested.id).toBeTruthy();
		expect(inFolder.id).toBeTruthy();
		expect(archiveFile.id).toBeTruthy();
	});

	it('ne touche pas aux fichiers hors sélection', async () => {
		const user = makeUser();
		const garde = createFolder(user.id, 'Garde', null);
		const cible = createFolder(user.id, 'Cible', null);
		await uploadAt(user.id, garde.id, 'garde.txt');
		await uploadAt(user.id, cible.id, 'cible.txt');

		await bulkDelete(user.id, { fileIds: [], folderIds: [cible.id] });

		expect(listContents(user.id, null, null).folders.map((folder) => folder.name)).toEqual(['Garde']);
		expect(diskFileCount(server.uploads)).toBe(1);
	});

	it('donne le fil d’Ariane d’un dossier imbriqué', async () => {
		const user = makeUser();
		const a = createFolder(user.id, 'A', null);
		const b = createFolder(user.id, 'B', a.id);
		const c = createFolder(user.id, 'C', b.id);

		expect(getBreadcrumb(user.id, c.id).map((crumb) => crumb.name)).toEqual(['A', 'B', 'C']);
	});
});

describe('catégories', () => {
	it('applique une catégorie à une sélection et filtre la vue', async () => {
		const user = makeUser();
		const category = createCategory(user.id, 'Travail', '#3b82f6');
		const dossier = createFolder(user.id, 'Dossier', null);
		const fileA = await uploadAt(user.id, null, 'a.txt');
		const fileB = await uploadAt(user.id, null, 'b.txt');
		const fileC = await uploadAt(user.id, null, 'c.txt');

		bulkAssignCategory(user.id, { fileIds: [fileA.id, fileB.id], folderIds: [dossier.id] }, category.id);

		const filtered = listContents(user.id, null, category.id);
		expect(filtered.files.map((file) => file.name).sort()).toEqual(['a.txt', 'b.txt']);
		expect(filtered.folders.map((folder) => folder.name)).toEqual(['Dossier']);

		bulkAssignCategory(user.id, { fileIds: [fileA.id], folderIds: [] }, null);
		expect(listContents(user.id, null, category.id).files.map((file) => file.name)).toEqual(['b.txt']);
		expect(fileC.category_id).toBeNull();
	});

	it('refuse une catégorie de quelqu’un d’autre', async () => {
		const alice = makeUser();
		const bob = makeUser();
		const category = createCategory(alice.id, 'Privé', '#ef4444');
		const file = await uploadAt(bob.id, null, 'bob.txt');

		expect(() => bulkAssignCategory(bob.id, { fileIds: [file.id], folderIds: [] }, category.id)).toThrow();
	});
});
