import { json } from '@sveltejs/kit';
import { errorResponse, requireUser } from '#lib/server/http.ts';
import { getFileRecord } from '#lib/server/services.ts';
import { fileResponse } from '#lib/server/download.ts';
import { readFile } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
	try {
		const user = requireUser(locals);
		const file = getFileRecord(user.id, params.id);
		if (!file) return json({ message: 'Fichier introuvable.' }, { status: 404 });

		let data: Uint8Array;
		try {
			data = await readFile(file.storage_name);
		} catch {
			return json({ message: 'Fichier physique absent.' }, { status: 410 });
		}

		return fileResponse(file, data, url.searchParams.get('download') === '1');
	} catch (error) {
		return errorResponse(error);
	}
};
