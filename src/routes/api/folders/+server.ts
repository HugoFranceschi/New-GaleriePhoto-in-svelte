import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { createFolder } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const parentId = typeof body.parentId === 'string' && body.parentId ? body.parentId : null;
		const folder = createFolder(user.id, String(body.name ?? ''), parentId);
		return json({ folder }, { status: 201 });
	} catch (error) {
		return errorResponse(error);
	}
};
