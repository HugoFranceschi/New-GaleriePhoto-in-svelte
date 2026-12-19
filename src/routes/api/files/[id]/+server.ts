import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { getFileRecord, renameFile } from '#lib/server/services.ts';
import { fileResponse } from '#lib/server/download.ts';
import { readFile } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, request, url }) => {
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

		return fileResponse(
			file,
			data,
			url.searchParams.get('download') === '1',
			request.headers.get('range')
		);
	} catch (error) {
		return errorResponse(error);
	}
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const file = renameFile(user.id, params.id, String(body.name ?? ''));
		return json({ file });
	} catch (error) {
		return errorResponse(error);
	}
};
