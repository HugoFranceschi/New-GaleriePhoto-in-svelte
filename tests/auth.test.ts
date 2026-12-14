import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authenticate, createSession, createUser, deleteSession, getUserBySession } from '#lib/server/auth.ts';
import { startServer, type TestServer } from './helpers/server';

let server: TestServer;

beforeEach(() => {
	server = startServer();
});

afterEach(() => {
	server.cleanup();
});

describe('comptes', () => {
	it('crée un compte et vérifie le mot de passe', () => {
		const user = createUser('Alice@Example.com', 'Alice', 'motdepasse123');
		expect(user.email).toBe('alice@example.com');

		expect(authenticate('alice@example.com', 'motdepasse123')?.id).toBe(user.id);
		expect(authenticate('alice@example.com', 'mauvais')).toBeNull();
	});

	it('refuse un email déjà utilisé', () => {
		createUser('bob@example.com', 'Bob', 'motdepasse123');
		expect(() => createUser('bob@example.com', 'Bob 2', 'motdepasse123')).toThrow();
	});

	it('ne stocke jamais le mot de passe en clair', async () => {
		const { getDb } = await import('#lib/server/db.ts');
		const user = createUser('claire@example.com', 'Claire', 'motdepasse123');
		const row = getDb()
			.prepare('SELECT password_hash FROM users WHERE id = ?')
			.get(user.id) as { password_hash: string };
		expect(row.password_hash).not.toContain('motdepasse123');
		expect(row.password_hash.startsWith('scrypt:')).toBe(true);
	});

	it('ouvre et ferme une session', () => {
		const user = createUser('denis@example.com', 'Denis', 'motdepasse123');
		const { token } = createSession(user.id);

		expect(getUserBySession(token)?.id).toBe(user.id);

		deleteSession(token);
		expect(getUserBySession(token)).toBeNull();
	});

	it('refuse un jeton de session inconnu', () => {
		expect(getUserBySession('jeton-invente')).toBeNull();
	});
});
