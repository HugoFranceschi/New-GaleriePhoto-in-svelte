import { error } from '@sveltejs/kit';
import { getBreadcrumb, getFolder, listContents } from '#lib/server/services.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params, url }) => {
	const user = locals.user!;
	const folder = getFolder(user.id, params.id);
	if (!folder) error(404, 'Dossier introuvable.');

	const categoryId = url.searchParams.get('category');
	const contents = listContents(user.id, folder.id, categoryId);

	return {
		...contents,
		folderId: folder.id,
		categoryId,
		breadcrumb: [{ id: null, name: 'Accueil' }, ...getBreadcrumb(user.id, folder.id)]
	};
};
