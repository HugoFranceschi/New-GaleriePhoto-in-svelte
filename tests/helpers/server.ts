import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase, setDb } from '#lib/server/db.ts';
import { setUploadDir } from '#lib/server/storage.ts';
import { createSession, createUser } from '#lib/server/auth.ts';
import type { User } from '#lib/types.ts';

export interface TestServer {
	dir: string;
	uploads: string;
	cleanup: () => void;
}

/** Fresh database and upload folder for one test. */
export function startServer(): TestServer {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-test-'));
	const uploads = path.join(dir, 'uploads');
	fs.mkdirSync(uploads, { recursive: true });
	setUploadDir(uploads);
	setDb(createDatabase(':memory:'));
	return {
		dir,
		uploads,
		cleanup: () => {
			setDb(null);
			fs.rmSync(dir, { recursive: true, force: true });
		}
	};
}

let counter = 0;

export function makeUser(email?: string): User {
	counter += 1;
	return createUser(email ?? `user${counter}@example.com`, `Utilisateur ${counter}`, 'motdepasse123');
}

export function makeSession(user: User): string {
	return createSession(user.id).token;
}

export function listUploads(uploads: string): string[] {
	return fs.readdirSync(uploads);
}

export function diskFileCount(uploads: string): number {
	return fs.readdirSync(uploads).length;
}

export function textData(value: string): Uint8Array {
	return new TextEncoder().encode(value);
}

export function localsFor(user: User | null): App.Locals {
	return { user };
}
