import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { bulkDelete, countBulk, normalizeTargets } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async ({ locals, request, url }) => {
	try {
		const user = requireUser(locals);
		const targets = normalizeTargets(await readJson(request));

		if (url.searchParams.get('dry') === '1') {
			return json(countBulk(user.id, targets));
		}

		const result = await bulkDelete(user.id, targets);
		return json({ ok: true, ...result });
	} catch (error) {
		return errorResponse(error);
	}
};

export const POST = DELETE;
