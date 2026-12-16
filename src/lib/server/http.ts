import { json } from '@sveltejs/kit';
import { AppError } from './services';
import type { User } from '../types';

export function requireUser(locals: App.Locals): User {
	if (!locals.user) throw new AppError(401, 'Connexion requise.');
	return locals.user;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
	try {
		const body = await request.json();
		return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}

export function errorResponse(error: unknown): Response {
	if (error instanceof AppError) {
		return json({ message: error.message }, { status: error.status });
	}
	if ((error as { status?: number })?.status === 413) {
		return json({ message: 'Fichier trop volumineux pour le serveur.' }, { status: 413 });
	}
	console.error(error);
	return json({ message: 'Erreur interne.' }, { status: 500 });
}
