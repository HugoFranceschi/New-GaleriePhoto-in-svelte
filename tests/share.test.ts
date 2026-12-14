import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	createFolder,
	createShare,
	getSharedFile,
	getShareView,
	revokeShare,
	storeUpload
} from '#lib/server/services.ts';
import { GET as sharedDownload } from '../src/routes/s/[token]/file/[id]/+server';
import { makeUser, startServer, textData, type TestServer } from './helpers/server';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

async function uploadAt(userId: string, folderId: string | null, path: string) {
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

describe('partage par lien', () => {
	it('partage un dossier avec ses sous-dossiers', async () => {
		const user = makeUser();
		const root = createFolder(user.id, 'Public', null);
		const sub = createFolder(user.id, 'Sous', root.id);
		const outside = createFolder(user.id, 'Privé', null);
		const insideFile = await uploadAt(user.id, sub.id, 'interieur.txt');
		await uploadAt(user.id, outside.id, 'exterieur.txt');

		const share = createShare(user.id, null, root.id);

		const view = getShareView(share.token, null);
		expect(view?.kind).toBe('folder');
		expect(view?.folders.map((folder) => folder.name)).toEqual(['Sous']);

		const subView = getShareView(share.token, sub.id);
		expect(subView?.files.map((file) => file.name)).toEqual(['interieur.txt']);
		expect(subView?.breadcrumb.map((crumb) => crumb.name)).toEqual(['Sous']);

		// Un dossier hors du partage est refusé.
		expect(getShareView(share.token, outside.id)).toBeNull();
		expect(getShareView('jeton-bidon', null)).toBeNull();

		// Le fichier partagé est accessible, celui du dehors non.
		expect(getSharedFile(share.token, insideFile.id)?.id).toBe(insideFile.id);
	});

	it('refuse le téléchargement d’un fichier hors du partage', async () => {
		const user = makeUser();
		const sharedFolder = createFolder(user.id, 'Public', null);
		const privateFolder = createFolder(user.id, 'Privé', null);
		await uploadAt(user.id, sharedFolder.id, 'ok.txt');
		const secret = await uploadAt(user.id, privateFolder.id, 'secret.txt');

		const share = createShare(user.id, null, sharedFolder.id);
		const response = await sharedDownload({
			params: { token: share.token, id: secret.id },
			url: new URL('http://localhost/s/token/file/id')
		} as unknown as Parameters<typeof sharedDownload>[0]);

		expect(response.status).toBe(404);
	});

	it('sert le fichier partagé en téléchargement', async () => {
		const user = makeUser();
		const folder = createFolder(user.id, 'Public', null);
		const file = await uploadAt(user.id, folder.id, 'rapport.txt');
		const share = createShare(user.id, null, folder.id);

		const response = await sharedDownload({
			params: { token: share.token, id: file.id },
			url: new URL('http://localhost/s/token/file/id')
		} as unknown as Parameters<typeof sharedDownload>[0]);

		expect(response.status).toBe(200);
		expect(response.headers.get('content-disposition')).toContain('rapport.txt');
		expect(await response.text()).toBe('contenu de rapport.txt');

		const revoked = revokeShare(user.id, share.id);
		expect(revoked).toBeUndefined();

		const afterRevoke = await sharedDownload({
			params: { token: share.token, id: file.id },
			url: new URL('http://localhost/s/token/file/id')
		} as unknown as Parameters<typeof sharedDownload>[0]);

		expect(afterRevoke.status).toBe(404);
		expect(getShareView(share.token, null)).toBeNull();
	});

	it('partage un fichier seul', async () => {
		const user = makeUser();
		const file = await uploadAt(user.id, null, 'seul.txt');
		const share = createShare(user.id, file.id, null);

		const view = getShareView(share.token, null);
		expect(view?.kind).toBe('file');
		expect(view?.file?.name).toBe('seul.txt');
		expect(getSharedFile(share.token, file.id)?.name).toBe('seul.txt');

		// Le jeton ne donne pas accès aux autres fichiers.
		const other = await uploadAt(user.id, null, 'autre.txt');
		expect(getSharedFile(share.token, other.id)).toBeNull();
	});
});
