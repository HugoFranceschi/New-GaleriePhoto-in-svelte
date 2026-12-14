import { error } from '@sveltejs/kit';
import { getShareView } from '#lib/server/services.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	const folderId = url.searchParams.get('folder');
	const view = getShareView(params.token, folderId);
	if (!view) error(404, 'Ce lien de partage n’est pas valide.');

	return { ...view, token: params.token };
};
