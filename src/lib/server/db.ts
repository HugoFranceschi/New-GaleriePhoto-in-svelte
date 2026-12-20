import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Db = InstanceType<typeof Database>;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
	id TEXT PRIMARY KEY,
	email TEXT NOT NULL UNIQUE,
	name TEXT NOT NULL,
	password_hash TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	expires_at TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
	id TEXT PRIMARY KEY,
	owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	color TEXT NOT NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS folders (
	id TEXT PRIMARY KEY,
	owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	parent_id TEXT REFERENCES folders(id) ON DELETE CASCADE,
	category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS files (
	id TEXT PRIMARY KEY,
	owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	storage_name TEXT NOT NULL UNIQUE,
	size INTEGER NOT NULL,
	mime_type TEXT NOT NULL,
	folder_id TEXT REFERENCES folders(id) ON DELETE CASCADE,
	category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
	content_hash TEXT,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shares (
	id TEXT PRIMARY KEY,
	token TEXT NOT NULL UNIQUE,
	owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	file_id TEXT REFERENCES files(id) ON DELETE CASCADE,
	folder_id TEXT REFERENCES folders(id) ON DELETE CASCADE,
	created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CHECK ((file_id IS NULL) <> (folder_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_categories_owner ON categories(owner_id);
CREATE INDEX IF NOT EXISTS idx_folders_owner ON folders(owner_id);
CREATE INDEX IF NOT EXISTS idx_folders_parent ON folders(parent_id);
CREATE INDEX IF NOT EXISTS idx_folders_category ON folders(category_id);
CREATE INDEX IF NOT EXISTS idx_files_owner ON files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_folder ON files(folder_id);
CREATE INDEX IF NOT EXISTS idx_files_category ON files(category_id);
CREATE INDEX IF NOT EXISTS idx_shares_owner ON shares(owner_id);
CREATE INDEX IF NOT EXISTS idx_shares_token ON shares(token);
`;

export function createDatabase(file: string): Db {
	if (file !== ':memory:') {
		fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
	}
	const db = new Database(file);
	db.pragma('journal_mode = WAL');
	db.pragma('foreign_keys = ON');
	db.exec(SCHEMA);
	const columns = db.prepare('PRAGMA table_info(files)').all() as { name: string }[];
	if (!columns.some((column) => column.name === 'content_hash')) {
		db.exec('ALTER TABLE files ADD COLUMN content_hash TEXT');
	}
	db.exec('CREATE INDEX IF NOT EXISTS idx_files_hash ON files(owner_id, content_hash)');
	return db;
}

let instance: Db | null = null;

export function getDb(): Db {
	if (!instance) {
		const file = process.env.DATABASE_PATH ?? path.resolve('data/app.db');
		instance = createDatabase(file);
	}
	return instance;
}

/** Used by tests to swap in a throw-away database. */
export function setDb(db: Db | null): void {
	instance = db;
}
