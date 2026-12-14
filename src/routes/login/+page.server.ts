import { fail, redirect } from '@sveltejs/kit';
import { authenticate, createSession, SESSION_COOKIE, SESSION_DURATION_MS } from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	redirectTo: url.searchParams.get('redirectTo') ?? '/'
});

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { email, message: 'Email et mot de passe obligatoires.' });
		}

		const user = authenticate(email, password);
		if (!user) {
			return fail(400, { email, message: 'Email ou mot de passe incorrect.' });
		}

		const { token } = createSession(user.id);
		cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: SESSION_DURATION_MS / 1000
		});

		const target = url.searchParams.get('redirectTo');
		redirect(303, target && target.startsWith('/') ? target : '/');
	}
};
