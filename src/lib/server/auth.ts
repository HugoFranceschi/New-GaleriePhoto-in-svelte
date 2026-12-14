import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { getDb } from './db';
import type { User } from '../types';

export const SESSION_COOKIE = 'session';
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

export function hashPassword(password: string): string {
	const salt = randomBytes(16).toString('hex');
	const hash = scryptSync(password, salt, 64).toString('hex');
	return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
	const [scheme, salt, hash] = stored.split(':');
	if (scheme !== 'scrypt' || !salt || !hash) return false;
	const expected = Buffer.from(hash, 'hex');
	const candidate = scryptSync(password, salt, expected.length);
	return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function tokenId(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export function createUser(email: string, name: string, password: string): User {
	const db = getDb();
	const cleanEmail = email.trim().toLowerCase();
	const cleanName = name.trim();
	const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
	if (existing) {
		throw new Error('Cet email est déjà utilisé.');
	}
	const user: User = { id: randomUUID(), email: cleanEmail, name: cleanName };
	db.prepare('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)').run(
		user.id,
		user.email,
		user.name,
		hashPassword(password)
	);
	return user;
}

export function authenticate(email: string, password: string): User | null {
	const db = getDb();
	const row = db
		.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?')
		.get(email.trim().toLowerCase()) as (User & { password_hash: string }) | undefined;
	if (!row) return null;
	if (!verifyPassword(password, row.password_hash)) return null;
	return { id: row.id, email: row.email, name: row.name };
}

export function createSession(userId: string): { token: string; expiresAt: string } {
	const token = randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();
	getDb()
		.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
		.run(tokenId(token), userId, expiresAt);
	return { token, expiresAt };
}

export function getUserBySession(token: string): User | null {
	const db = getDb();
	const row = db
		.prepare(
			`SELECT u.id, u.email, u.name, s.expires_at
			 FROM sessions s JOIN users u ON u.id = s.user_id
			 WHERE s.id = ?`
		)
		.get(tokenId(token)) as (User & { expires_at: string }) | undefined;
	if (!row) return null;
	if (new Date(row.expires_at).getTime() < Date.now()) {
		deleteSession(token);
		return null;
	}
	return { id: row.id, email: row.email, name: row.name };
}

export function deleteSession(token: string): void {
	getDb().prepare('DELETE FROM sessions WHERE id = ?').run(tokenId(token));
}
