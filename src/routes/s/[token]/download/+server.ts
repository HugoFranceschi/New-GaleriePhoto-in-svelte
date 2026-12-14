import { json } from '@sveltejs/kit';
import { archiveResponse } from '#lib/server/archive.ts';
import { buildShareArchive } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
	const archive = buildShareArchive(params.token, url.searchParams.get('folder'));
	if (!archive) return json({ message: 'Lien de partage invalide.' }, { status: 404 });

	const response = await archiveResponse(archive);
	if (!response) return json({ message: 'Fichiers physiques absents.' }, { status: 410 });
	return response;
};
