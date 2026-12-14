import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { createCategory, deleteCategory, listCategories } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ locals }) => {
	try {
		const user = requireUser(locals);
		return json({ categories: listCategories(user.id) });
	} catch (error) {
		return errorResponse(error);
	}
};

export const POST: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const category = createCategory(user.id, String(body.name ?? ''), String(body.color ?? ''));
		return json({ category }, { status: 201 });
	} catch (error) {
		return errorResponse(error);
	}
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		deleteCategory(user.id, String(body.id ?? ''));
		return json({ ok: true });
	} catch (error) {
		return errorResponse(error);
	}
};
