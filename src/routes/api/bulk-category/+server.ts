import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { bulkAssignCategory, normalizeTargets } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const targets = normalizeTargets(body);
		const categoryId = typeof body.categoryId === 'string' && body.categoryId ? body.categoryId : null;
		const result = bulkAssignCategory(user.id, targets, categoryId);
		return json({ ok: true, ...result });
	} catch (error) {
		return errorResponse(error);
	}
};
