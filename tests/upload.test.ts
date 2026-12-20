import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listContents, storeUpload, storeUploadResult } from '#lib/server/services.ts';
import { POST as uploadRoute } from '../src/routes/api/upload/+server';
import { getUploadDir } from '#lib/server/storage.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listUploads, localsFor, makeUser, startServer, textData, type TestServer } from './helpers/server';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

describe('import de fichiers', () => {
	it('recrée l’arborescence depuis le chemin relatif', async () => {
		const user = makeUser();

		const file = await storeUpload(user.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'Vacances/Ete/photo.jpg',
			name: 'photo.jpg',
			mimeType: 'image/jpeg',
			data: textData('image')
		});

		const root = listContents(user.id, null, null);
		expect(root.folders.map((folder) => folder.name)).toEqual(['Vacances']);

		const vacances = root.folders[0];
		const vacancesContent = listContents(user.id, vacances.id, null);
		expect(vacancesContent.folders.map((folder) => folder.name)).toEqual(['Ete']);

		const ete = vacancesContent.folders[0];
		const eteContent = listContents(user.id, ete.id, null);
		expect(eteContent.files.map((entry) => entry.id)).toEqual([file.id]);
		expect(eteContent.files[0].folder_id).toBe(ete.id);
	});

	it('ne crée pas de doublon de dossier sur deux imports identiques', async () => {
		const user = makeUser();
		const payload = {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'Projets/2026/note.txt',
			name: 'note.txt',
			mimeType: 'text/plain',
			data: textData('note')
		};

		await storeUpload(user.id, payload);
		await storeUpload(user.id, { ...payload, data: textData('note 2') });

		const root = listContents(user.id, null, null);
		expect(root.folders).toHaveLength(1);

		const projets = root.folders[0];
		const projetsContent = listContents(user.id, projets.id, null);
		expect(projetsContent.folders).toHaveLength(1);

		const target = projetsContent.folders[0];
		expect(listContents(user.id, target.id, null).files).toHaveLength(2);
	});

	it('place un fichier sans chemin dans le dossier courant', async () => {
		const user = makeUser();
		const parent = await storeUpload(user.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'dossier/fichier.txt',
			name: 'fichier.txt',
			mimeType: 'text/plain',
			data: textData('a')
		});
		const folderId = parent.folder_id;
		expect(folderId).not.toBeNull();

		const child = await storeUpload(user.id, {
			parentFolderId: folderId,
			categoryId: null,
			relativePath: 'enfant.txt',
			name: 'enfant.txt',
			mimeType: 'text/plain',
			data: textData('b')
		});

		expect(child.folder_id).toBe(folderId);
	});

	it('écrit le fichier physique sous un nom unique et garde le contenu', async () => {
		const user = makeUser();
		const data = textData('contenu intact');
		const file = await storeUpload(user.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'copie.txt',
			name: 'copie.txt',
			mimeType: 'text/plain',
			data
		});

		const names = listUploads(server.uploads);
		expect(names).toHaveLength(1);
		expect(names[0]).not.toBe('copie.txt');
		expect(readFileSync(join(getUploadDir(), names[0]), 'utf-8')).toBe('contenu intact');
		expect(file.size).toBe(data.byteLength);
	});

	it('accepte plusieurs fichiers dans une requête et reconstruit les dossiers', async () => {
		const user = makeUser();
		const form = new FormData();
		const entries = [
			['Rapports/janvier.csv', 'a:1'],
			['Rapports/fevrier.csv', 'b:2'],
			['Photos/chat.png', 'png']
		];
		for (const [path, content] of entries) {
			const name = path.split('/').at(-1) as string;
			form.append('files', new File([content], name, { type: 'text/plain' }));
			form.append('relativePaths', path);
		}

		const response = await uploadRoute({
			locals: localsFor(user),
			request: new Request('http://localhost/api/upload', { method: 'POST', body: form })
		} as unknown as Parameters<typeof uploadRoute>[0]);

		expect(response.status).toBe(201);
		expect(await response.json()).toMatchObject({ imported: 3 });

		const root = listContents(user.id, null, null);
		expect(root.folders.map((folder) => folder.name).sort()).toEqual(['Photos', 'Rapports']);
		expect(listUploads(server.uploads)).toHaveLength(3);
	});

	it('ignore un fichier dont le contenu existe déjà pour ce compte', async () => {
		const user = makeUser();
		const payload = {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'chat.png',
			name: 'chat.png',
			mimeType: 'image/png',
			data: textData('image identique')
		};

		const first = await storeUpload(user.id, payload);
		const second = await storeUploadResult(user.id, { ...payload, relativePath: 'autre/chat.png' });

		expect(second.duplicate).toBe(true);
		expect(second.file.id).toBe(first.id);
		expect(listUploads(server.uploads)).toHaveLength(1);

		const root = listContents(user.id, null, null);
		expect(root.folders).toHaveLength(0);
		expect(root.files).toHaveLength(1);
	});

	it('accepte le même contenu pour deux comptes différents', async () => {
		const alice = makeUser();
		const bob = makeUser();
		const payload = {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'photo.jpg',
			name: 'photo.jpg',
			mimeType: 'image/jpeg',
			data: textData('meme photo')
		};

		const a = await storeUploadResult(alice.id, payload);
		const b = await storeUploadResult(bob.id, payload);

		expect(a.duplicate).toBe(false);
		expect(b.duplicate).toBe(false);
		expect(b.file.id).not.toBe(a.file.id);
	});
});
