import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bulkDelete, getFile, getFileRecord, listContents, storeUpload } from '#lib/server/services.ts';
import { GET as downloadFile } from '../src/routes/api/files/[id]/+server';
import { DELETE as bulkDeleteRoute } from '../src/routes/api/bulk-delete/+server';
import { listUploads, localsFor, makeUser, startServer, textData, type TestServer } from './helpers/server';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

describe('isolation entre comptes', () => {
	it('ne montre pas les fichiers d’un autre compte', async () => {
		const alice = makeUser();
		const bob = makeUser();
		const file = await storeUpload(alice.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'secret.txt',
			name: 'secret.txt',
			mimeType: 'text/plain',
			data: textData('données privées')
		});

		expect(getFile(alice.id, file.id)).not.toBeNull();
		expect(getFile(bob.id, file.id)).toBeNull();
		expect(getFileRecord(bob.id, file.id)).toBeNull();
		expect(listContents(bob.id, null, null).files).toHaveLength(0);
	});

	it('refuse la suppression des fichiers d’un autre compte', async () => {
		const alice = makeUser();
		const bob = makeUser();
		const file = await storeUpload(alice.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'secret.txt',
			name: 'secret.txt',
			mimeType: 'text/plain',
			data: textData('données privées')
		});

		await expect(bulkDelete(bob.id, { fileIds: [file.id], folderIds: [] })).rejects.toThrow();
		expect(getFile(alice.id, file.id)).not.toBeNull();
		expect(listUploads(server.uploads)).toHaveLength(1);
	});

	it('répond 404 sur le téléchargement du fichier d’un autre compte', async () => {
		const alice = makeUser();
		const bob = makeUser();
		const file = await storeUpload(alice.id, {
			parentFolderId: null,
			categoryId: null,
			relativePath: 'secret.txt',
			name: 'secret.txt',
			mimeType: 'text/plain',
			data: textData('données privées')
		});

		const response = await downloadFile({
			locals: localsFor(bob),
			params: { id: file.id },
			url: new URL(`http://localhost/api/files/${file.id}`)
		} as unknown as Parameters<typeof downloadFile>[0]);

		expect(response.status).toBe(404);
	});

	it('répond 401 sans session sur les routes API', async () => {
		const response = await bulkDeleteRoute({
			locals: localsFor(null),
			request: new Request('http://localhost/api/bulk-delete', {
				method: 'DELETE',
				body: JSON.stringify({ fileIds: [], folderIds: [] })
			}),
			url: new URL('http://localhost/api/bulk-delete')
		} as unknown as Parameters<typeof bulkDeleteRoute>[0]);

		expect(response.status).toBe(401);
	});
});
