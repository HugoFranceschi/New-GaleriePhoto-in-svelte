import { json } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { getUserBySession, SESSION_COOKIE } from '#lib/server/auth.ts';

const PUBLIC_PATHS = ['/login', '/register'];
const PUBLIC_PREFIXES = ['/s/'];

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	event.locals.user = token ? getUserBySession(token) : null;

	const path = event.url.pathname;
	const isPublic = PUBLIC_PATHS.includes(path) || PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix));

	if (!event.locals.user && !isPublic) {
		if (path.startsWith('/api/')) {
			return json({ message: 'Connexion requise.' }, { status: 401 });
		}
		const redirectTo = encodeURIComponent(path + event.url.search);
		return new Response(null, { status: 303, headers: { location: `/login?redirectTo=${redirectTo}` } });
	}

	if (event.locals.user && PUBLIC_PATHS.includes(path)) {
		return new Response(null, { status: 303, headers: { location: '/' } });
	}

	return resolve(event);
};
