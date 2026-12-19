import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { renameFolder } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const folder = renameFolder(user.id, params.id, String(body.name ?? ''));
		return json({ folder });
	} catch (error) {
		return errorResponse(error);
	}
};
