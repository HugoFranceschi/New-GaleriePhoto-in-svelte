import { json } from '@sveltejs/kit';
import { errorResponse, requireUser } from '#lib/server/http.ts';
import { archiveResponse } from '#lib/server/archive.ts';
import { fileResponse } from '#lib/server/download.ts';
import { buildArchive, getFileRecord } from '#lib/server/services.ts';
import { readFile } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

function readIds(url: URL, key: string): string[] {
	return url.searchParams
		.getAll(key)
		.flatMap((value) => value.split(','))
		.map((value) => value.trim())
		.filter(Boolean);
}

export const GET: RequestHandler = async ({ locals, url }) => {
	try {
		const user = requireUser(locals);
		const fileIds = readIds(url, 'file');
		const folderIds = readIds(url, 'folder');
		if (fileIds.length === 0 && folderIds.length === 0) {
			return json({ message: 'Aucun élément à télécharger.' }, { status: 400 });
		}

		// One file alone: send it as is, without a ZIP.
		if (fileIds.length === 1 && folderIds.length === 0) {
			const file = getFileRecord(user.id, fileIds[0]);
			if (!file) return json({ message: 'Fichier introuvable.' }, { status: 404 });
			try {
				const data = await readFile(file.storage_name);
				return fileResponse(file, data, true);
			} catch {
				return json({ message: 'Fichier physique absent.' }, { status: 410 });
			}
		}

		const archive = buildArchive(user.id, { fileIds, folderIds });
		const response = await archiveResponse(archive);
		if (!response) return json({ message: 'Fichiers physiques absents.' }, { status: 410 });
		return response;
	} catch (error) {
		return errorResponse(error);
	}
};
