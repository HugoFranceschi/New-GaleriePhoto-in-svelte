import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	buildArchive,
	buildShareArchive,
	createShare,
	listContents,
	storeUpload
} from '#lib/server/services.ts';
import { GET as downloadRoute } from '../src/routes/api/download/+server';
import { GET as sharedArchiveRoute } from '../src/routes/s/[token]/download/+server';
import { localsFor, makeUser, startServer, textData, type TestServer } from './helpers/server';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

async function upload(userId: string, path: string, content: string) {
	const name = path.split('/').at(-1) as string;
	return storeUpload(userId, {
		parentFolderId: null,
		categoryId: null,
		relativePath: path,
		name,
		mimeType: 'image/png',
		data: textData(content)
	});
}

/** Minimal reader for archives built with the "store" method. */
function readZip(buffer: Uint8Array): Map<string, string> {
	const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
	const decoder = new TextDecoder();
	const files = new Map<string, string>();
	let offset = 0;
	while (offset + 30 <= buffer.length && view.getUint32(offset, true) === 0x04034b50) {
		const size = view.getUint32(offset + 18, true);
		const nameLength = view.getUint16(offset + 26, true);
		const name = decoder.decode(buffer.subarray(offset + 30, offset + 30 + nameLength));
		const start = offset + 30 + nameLength;
		files.set(name, decoder.decode(buffer.subarray(start, start + size)));
		offset = start + size;
	}
	return files;
}

function callDownload(url: string, user: ReturnType<typeof makeUser>) {
	return downloadRoute({
		locals: localsFor(user),
		url: new URL(url)
	} as unknown as Parameters<typeof downloadRoute>[0]);
}

describe('téléchargement des dossiers', () => {
	it('met l’arborescence du dossier dans l’archive', async () => {
		const user = makeUser();
		await upload(user.id, 'Photos/chat.png', 'chat');
		await upload(user.id, 'Photos/2026/plage.png', 'plage');
		const photos = listContents(user.id, null, null).folders[0];

		const archive = buildArchive(user.id, { fileIds: [], folderIds: [photos.id] });
		expect(archive.name).toBe('Photos');
		expect(archive.entries.map((entry) => entry.path).sort()).toEqual([
			'2026/plage.png',
			'chat.png'
		]);
	});

	it('répond un ZIP depuis /api/download', async () => {
		const user = makeUser();
		await upload(user.id, 'Photos/chat.png', 'chat');
		await upload(user.id, 'Photos/2026/plage.png', 'plage');
		const photos = listContents(user.id, null, null).folders[0];

		const response = await callDownload(
			`http://localhost/api/download?folder=${photos.id}`,
			user
		);

		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('application/zip');
		expect(response.headers.get('content-disposition')).toContain('Photos.zip');

		const files = readZip(new Uint8Array(await response.arrayBuffer()));
		expect([...files.keys()].sort()).toEqual(['2026/plage.png', 'chat.png']);
		expect(files.get('chat.png')).toBe('chat');
		expect(files.get('2026/plage.png')).toBe('plage');
	});

	it('télécharge une image seule en pièce jointe', async () => {
		const user = makeUser();
		const file = await upload(user.id, 'chat.png', 'image-bytes');

		const response = await callDownload(`http://localhost/api/download?file=${file.id}`, user);

		expect(response.status).toBe(200);
		expect(response.headers.get('content-disposition')).toContain('attachment');
		expect(await response.text()).toBe('image-bytes');
	});

	it('refuse le dossier d’un autre compte', async () => {
		const owner = makeUser();
		const other = makeUser();
		await upload(owner.id, 'Privé/secret.png', 'secret');
		const folder = listContents(owner.id, null, null).folders[0];

		const response = await callDownload(
			`http://localhost/api/download?folder=${folder.id}`,
			other
		);

		expect(response.status).toBe(403);
	});

	it('archive le dossier partagé depuis un sous-dossier', async () => {
		const user = makeUser();
		await upload(user.id, 'Public/2026/plage.png', 'plage');
		const root = listContents(user.id, null, null).folders[0];
		const sub = listContents(user.id, root.id, null).folders[0];
		const share = createShare(user.id, null, root.id);

		const archive = buildShareArchive(share.token, sub.id);
		expect(archive?.name).toBe('2026');
		expect(archive?.entries.map((entry) => entry.path)).toEqual(['plage.png']);

		expect(buildShareArchive('jeton-bidon', null)).toBeNull();
	});

	it('sert le ZIP du dossier partagé sans session', async () => {
		const user = makeUser();
		await upload(user.id, 'Public/plage.png', 'plage');
		const root = listContents(user.id, null, null).folders[0];
		const share = createShare(user.id, null, root.id);

		const response = await sharedArchiveRoute({
			params: { token: share.token },
			url: new URL('http://localhost/s/token/download')
		} as unknown as Parameters<typeof sharedArchiveRoute>[0]);

		expect(response.status).toBe(200);
		expect(readZip(new Uint8Array(await response.arrayBuffer())).get('plage.png')).toBe('plage');

		const denied = await sharedArchiveRoute({
			params: { token: 'jeton-bidon' },
			url: new URL('http://localhost/s/token/download')
		} as unknown as Parameters<typeof sharedArchiveRoute>[0]);
		expect(denied.status).toBe(404);
	});
});
