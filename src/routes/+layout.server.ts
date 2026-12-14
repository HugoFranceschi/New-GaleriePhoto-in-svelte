import { listCategories } from '#lib/server/services.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	if (!locals.user) {
		return { user: null, categories: [] };
	}
	return { user: locals.user, categories: listCategories(locals.user.id) };
};
