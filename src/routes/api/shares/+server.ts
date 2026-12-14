import { json } from '@sveltejs/kit';
import { errorResponse, readJson, requireUser } from '#lib/server/http.ts';
import { createShare, getShareToken, revokeShare } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		const fileId = typeof body.fileId === 'string' && body.fileId ? body.fileId : null;
		const folderId = typeof body.folderId === 'string' && body.folderId ? body.folderId : null;
		const share = createShare(user.id, fileId, folderId);
		return json({ share }, { status: 201 });
	} catch (error) {
		return errorResponse(error);
	}
};

export const GET: RequestHandler = ({ locals, url }) => {
	try {
		const user = requireUser(locals);
		const fileId = url.searchParams.get('fileId');
		const folderId = url.searchParams.get('folderId');
		const share = getShareToken(user.id, fileId, folderId);
		return json({ share });
	} catch (error) {
		return errorResponse(error);
	}
};

export const DELETE: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const body = await readJson(request);
		revokeShare(user.id, String(body.id ?? ''));
		return json({ ok: true });
	} catch (error) {
		return errorResponse(error);
	}
};
