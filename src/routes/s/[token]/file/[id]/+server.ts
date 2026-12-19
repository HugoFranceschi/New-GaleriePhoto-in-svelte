import { json } from '@sveltejs/kit';
import { getSharedFile, getStorageName } from '#lib/server/services.ts';
import { fileResponse } from '#lib/server/download.ts';
import { readFile } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, request, url }) => {
	const file = getSharedFile(params.token, params.id);
	if (!file) return json({ message: 'Fichier introuvable.' }, { status: 404 });

	const storageName = getStorageName(file.id);
	if (!storageName) return json({ message: 'Fichier introuvable.' }, { status: 404 });

	try {
		const data = await readFile(storageName);
		return fileResponse(
			file,
			data,
			url.searchParams.get('download') === '1',
			request?.headers?.get('range') ?? null
		);
	} catch {
		return json({ message: 'Fichier physique absent.' }, { status: 410 });
	}
};
