import { json } from '@sveltejs/kit';
import { errorResponse, requireUser } from '#lib/server/http.ts';
import { storeUpload } from '#lib/server/services.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
	try {
		const user = requireUser(locals);
		const form = await request.formData();
		const parentFolderId = String(form.get('parentFolderId') ?? '') || null;
		const categoryId = String(form.get('categoryId') ?? '') || null;
		const files = form.getAll('files').filter((entry): entry is File => entry instanceof File);
		const paths = form.getAll('relativePaths').map((entry) => String(entry));

		if (files.length === 0) {
			return json({ message: 'Aucun fichier reçu.' }, { status: 400 });
		}

		const imported: string[] = [];
		for (const [index, file] of files.entries()) {
			const relativePath = paths[index] ?? file.name;
			const data = new Uint8Array(await file.arrayBuffer());
			const stored = await storeUpload(user.id, {
				parentFolderId,
				categoryId,
				relativePath,
				name: file.name,
				mimeType: file.type,
				data
			});
			imported.push(stored.id);
		}

		return json({ imported: imported.length, ids: imported }, { status: 201 });
	} catch (error) {
		return errorResponse(error);
	}
};
