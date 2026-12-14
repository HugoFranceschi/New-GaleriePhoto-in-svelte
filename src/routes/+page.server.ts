import { listContents } from '#lib/server/services.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const user = locals.user!;
	const categoryId = url.searchParams.get('category');
	const contents = listContents(user.id, null, categoryId);

	return {
		...contents,
		folderId: null,
		categoryId,
		breadcrumb: [{ id: null, name: 'Accueil' }]
	};
};
