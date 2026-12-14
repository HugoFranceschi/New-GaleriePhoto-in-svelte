import { fail, redirect } from '@sveltejs/kit';
import { createSession, createUser, SESSION_COOKIE, SESSION_DURATION_MS } from '#lib/server/auth.ts';
import type { Actions } from './$types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const email = String(form.get('email') ?? '').trim();
		const password = String(form.get('password') ?? '');

		if (!name) return fail(400, { name, email, message: 'Le nom est obligatoire.' });
		if (!EMAIL_RE.test(email)) return fail(400, { name, email, message: 'Email invalide.' });
		if (password.length < 8) {
			return fail(400, { name, email, message: 'Le mot de passe doit faire au moins 8 caractères.' });
		}

		let userId: string;
		try {
			userId = createUser(email, name, password).id;
		} catch (error) {
			return fail(400, { name, email, message: (error as Error).message });
		}

		const { token } = createSession(userId);
		cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: SESSION_DURATION_MS / 1000
		});

		redirect(303, '/');
	}
};
