import { json } from '@sveltejs/kit';
import { errorResponse, requireUser } from '#lib/server/http.ts';
import { storeUploadResult } from '#lib/server/services.ts';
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

		const ids: string[] = [];
		let imported = 0;
		let duplicates = 0;
		for (const [index, file] of files.entries()) {
			const relativePath = paths[index] ?? file.name;
			const data = new Uint8Array(await file.arrayBuffer());
			const stored = await storeUploadResult(user.id, {
				parentFolderId,
				categoryId,
				relativePath,
				name: file.name,
				mimeType: file.type,
				data
			});
			ids.push(stored.file.id);
			if (stored.duplicate) duplicates += 1;
			else imported += 1;
		}

		return json({ imported, duplicates, ids }, { status: 201 });
	} catch (error) {
		return errorResponse(error);
	}
};
