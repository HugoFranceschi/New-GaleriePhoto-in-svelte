import { createHash, randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';
import { getDb } from './db';
import { resolveMimeType } from '../format';
import { deletePhysicalFiles, readFile, saveFile } from './storage';
import type { BreadcrumbItem, BulkTargets, Category, FileItem, FileRecord, Folder, ShareLink } from '../types';

export class AppError extends Error {
	status: number;

	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

function fail(status: number, message: string): never {
	throw new AppError(status, message);
}

const COLOR_RE = /^#[0-9a-f]{6}$/i;

const FOLDER_COLUMNS = 'id, name, parent_id, category_id, created_at';
const FILE_COLUMNS = 'id, name, size, mime_type, folder_id, category_id, created_at';

function placeholders(count: number): string {
	return Array.from({ length: count }, () => '?').join(', ');
}

function uniqueIds(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const ids = value.filter((item): item is string => typeof item === 'string' && item.length > 0);
	return [...new Set(ids)];
}

export function normalizeTargets(body: Record<string, unknown>): BulkTargets {
	return { fileIds: uniqueIds(body.fileIds), folderIds: uniqueIds(body.folderIds) };
}

/* ---------------------------------------------------------------- categories */

export function listCategories(ownerId: string): Category[] {
	return getDb()
		.prepare('SELECT id, name, color FROM categories WHERE owner_id = ? ORDER BY name COLLATE NOCASE')
		.all(ownerId) as Category[];
}

export function createCategory(ownerId: string, name: string, color: string): Category {
	const clean = (name ?? '').trim();
	if (!clean) fail(400, 'Le nom est obligatoire.');
	if (clean.length > 60) fail(400, 'Le nom est trop long (60 caractères maximum).');
	const hex = (color ?? '').trim();
	if (!COLOR_RE.test(hex)) fail(400, 'Couleur invalide.');
	const db = getDb();
	const existing = db
		.prepare('SELECT id FROM categories WHERE owner_id = ? AND name = ? COLLATE NOCASE')
		.get(ownerId, clean);
	if (existing) fail(409, 'Une catégorie porte déjà ce nom.');
	const category: Category = { id: randomUUID(), name: clean, color: hex.toLowerCase() };
	db.prepare('INSERT INTO categories (id, owner_id, name, color) VALUES (?, ?, ?, ?)').run(
		category.id,
		ownerId,
		category.name,
		category.color
	);
	return category;
}

export function deleteCategory(ownerId: string, id: string): void {
	const result = getDb().prepare('DELETE FROM categories WHERE id = ? AND owner_id = ?').run(id, ownerId);
	if (result.changes === 0) fail(404, 'Catégorie introuvable.');
}

function assertCategory(ownerId: string, categoryId: string): void {
	const row = getDb()
		.prepare('SELECT id FROM categories WHERE id = ? AND owner_id = ?')
		.get(categoryId, ownerId);
	if (!row) fail(400, 'Catégorie inconnue.');
}

/* ------------------------------------------------------------------- folders */

export function getFolder(ownerId: string, id: string): Folder | null {
	return (
		(getDb()
			.prepare(`SELECT ${FOLDER_COLUMNS} FROM folders WHERE id = ? AND owner_id = ?`)
			.get(id, ownerId) as Folder | undefined) ?? null
	);
}

function assertFolder(ownerId: string, id: string): Folder {
	const folder = getFolder(ownerId, id);
	if (!folder) fail(404, 'Dossier introuvable.');
	return folder;
}

export function createFolder(ownerId: string, name: string, parentId: string | null): Folder {
	const clean = (name ?? '').trim();
	if (!clean) fail(400, 'Le nom est obligatoire.');
	if (clean.length > 120) fail(400, 'Le nom est trop long (120 caractères maximum).');
	if (clean === '.' || clean === '..' || clean.includes('/')) fail(400, 'Nom de dossier invalide.');
	if (parentId) assertFolder(ownerId, parentId);
	const db = getDb();
	const existing = db
		.prepare('SELECT id FROM folders WHERE owner_id = ? AND parent_id IS ? AND name = ? COLLATE NOCASE')
		.get(ownerId, parentId, clean);
	if (existing) fail(409, 'Un dossier porte déjà ce nom ici.');
	const id = randomUUID();
	db.prepare('INSERT INTO folders (id, owner_id, name, parent_id) VALUES (?, ?, ?, ?)').run(
		id,
		ownerId,
		clean,
		parentId
	);
	return assertFolder(ownerId, id);
}

export function renameFolder(ownerId: string, id: string, name: string): Folder {
	const clean = (name ?? '').trim();
	if (!clean) fail(400, 'Le nom est obligatoire.');
	if (clean.length > 120) fail(400, 'Le nom est trop long (120 caractères maximum).');
	if (clean === '.' || clean === '..' || /[\\/]/.test(clean)) fail(400, 'Nom de dossier invalide.');
	const folder = assertFolder(ownerId, id);
	const db = getDb();
	const existing = db
		.prepare(
			'SELECT id FROM folders WHERE owner_id = ? AND parent_id IS ? AND name = ? COLLATE NOCASE AND id <> ?'
		)
		.get(ownerId, folder.parent_id, clean, id);
	if (existing) fail(409, 'Un dossier porte déjà ce nom ici.');
	db.prepare('UPDATE folders SET name = ? WHERE id = ? AND owner_id = ?').run(clean, id, ownerId);
	return assertFolder(ownerId, id);
}

/** Ancestors of a folder, oldest first. */
export function getBreadcrumb(ownerId: string, folderId: string | null): BreadcrumbItem[] {
	const db = getDb();
	const statement = db.prepare('SELECT id, name, parent_id FROM folders WHERE id = ? AND owner_id = ?');
	const chain: BreadcrumbItem[] = [];
	let current = folderId;
	let guard = 0;
	while (current && guard++ < 200) {
		const row = statement.get(current, ownerId) as { id: string; name: string; parent_id: string | null } | undefined;
		if (!row) break;
		chain.push({ id: row.id, name: row.name });
		current = row.parent_id;
	}
	return chain.reverse();
}

export interface Contents {
	folders: Folder[];
	files: FileItem[];
}

export function listContents(ownerId: string, folderId: string | null, categoryId: string | null): Contents {
	const db = getDb();
	if (categoryId) {
		assertCategory(ownerId, categoryId);
		return {
			folders: db
				.prepare(
					`SELECT ${FOLDER_COLUMNS} FROM folders WHERE owner_id = ? AND category_id = ? ORDER BY name COLLATE NOCASE`
				)
				.all(ownerId, categoryId) as Folder[],
			files: db
				.prepare(
					`SELECT ${FILE_COLUMNS} FROM files WHERE owner_id = ? AND category_id = ? ORDER BY name COLLATE NOCASE`
				)
				.all(ownerId, categoryId) as FileItem[]
		};
	}
	if (folderId) assertFolder(ownerId, folderId);
	return {
		folders: db
			.prepare(
				`SELECT ${FOLDER_COLUMNS} FROM folders WHERE owner_id = ? AND parent_id IS ? ORDER BY name COLLATE NOCASE`
			)
			.all(ownerId, folderId) as Folder[],
		files: db
			.prepare(
				`SELECT ${FILE_COLUMNS} FROM files WHERE owner_id = ? AND folder_id IS ? ORDER BY name COLLATE NOCASE`
			)
			.all(ownerId, folderId) as FileItem[]
	};
}

/** Creates the missing folders of a relative path and returns the deepest one. */
export function ensureFolderPath(ownerId: string, parentId: string | null, segments: string[]): string | null {
	const db = getDb();
	const find = db.prepare(
		'SELECT id FROM folders WHERE owner_id = ? AND parent_id IS ? AND name = ? COLLATE NOCASE'
	);
	const insert = db.prepare('INSERT INTO folders (id, owner_id, name, parent_id) VALUES (?, ?, ?, ?)');
	let current = parentId;
	for (const raw of segments) {
		const name = raw.trim();
		if (!name || name === '.' || name === '..') continue;
		const found = find.get(ownerId, current, name) as { id: string } | undefined;
		if (found) {
			current = found.id;
			continue;
		}
		const id = randomUUID();
		insert.run(id, ownerId, name.slice(0, 120), current);
		current = id;
	}
	return current;
}

/* --------------------------------------------------------------------- files */

export function getFile(ownerId: string, id: string): FileItem | null {
	return (
		(getDb()
			.prepare(`SELECT ${FILE_COLUMNS} FROM files WHERE id = ? AND owner_id = ?`)
			.get(id, ownerId) as FileItem | undefined) ?? null
	);
}

export function getFileRecord(ownerId: string, id: string): FileRecord | null {
	return (
		(getDb()
			.prepare(
				`SELECT ${FILE_COLUMNS}, owner_id, storage_name FROM files WHERE id = ? AND owner_id = ?`
			)
			.get(id, ownerId) as FileRecord | undefined) ?? null
	);
}

export function renameFile(ownerId: string, id: string, name: string): FileItem {
	const clean = (name ?? '').trim();
	if (!clean) fail(400, 'Le nom est obligatoire.');
	if (clean.length > 255) fail(400, 'Le nom est trop long (255 caractères maximum).');
	if (clean === '.' || clean === '..' || /[\\/]/.test(clean)) fail(400, 'Nom de fichier invalide.');
	const result = getDb()
		.prepare('UPDATE files SET name = ? WHERE id = ? AND owner_id = ?')
		.run(clean, id, ownerId);
	if (result.changes === 0) fail(404, 'Fichier introuvable.');
	return getFile(ownerId, id) as FileItem;
}

export function getStorageName(fileId: string): string | null {
	const row = getDb().prepare('SELECT storage_name FROM files WHERE id = ?').get(fileId) as
		| { storage_name: string }
		| undefined;
	return row?.storage_name ?? null;
}

export interface UploadInput {
	parentFolderId: string | null;
	categoryId: string | null;
	relativePath: string;
	name: string;
	mimeType: string;
	data: Uint8Array;
}

let hashesBackfilled = false;

/** Fills content_hash for files imported before duplicate detection existed. */
async function ensureContentHashes(): Promise<void> {
	if (hashesBackfilled) return;
	hashesBackfilled = true;
	const db = getDb();
	const rows = db.prepare('SELECT id, storage_name FROM files WHERE content_hash IS NULL').all() as {
		id: string;
		storage_name: string;
	}[];
	for (const row of rows) {
		try {
			const hash = createHash('sha256').update(await readFile(row.storage_name)).digest('hex');
			db.prepare('UPDATE files SET content_hash = ? WHERE id = ?').run(hash, row.id);
		} catch {
			// Physical file missing: keep the hash empty.
		}
	}
}

export interface UploadResult {
	file: FileItem;
	/** True when the same content already exists in the owner's files. */
	duplicate: boolean;
}

export async function storeUploadResult(ownerId: string, input: UploadInput): Promise<UploadResult> {
	const db = getDb();
	if (input.parentFolderId) assertFolder(ownerId, input.parentFolderId);
	if (input.categoryId) assertCategory(ownerId, input.categoryId);
	await ensureContentHashes();

	const contentHash = createHash('sha256').update(input.data).digest('hex');
	const existing = db
		.prepare('SELECT id FROM files WHERE owner_id = ? AND content_hash = ?')
		.get(ownerId, contentHash) as { id: string } | undefined;
	if (existing) {
		return { file: getFile(ownerId, existing.id) as FileItem, duplicate: true };
	}

	const segments = input.relativePath.split(/[\\/]+/).filter(Boolean);
	const fromPath = segments.pop();
	const name = (fromPath || input.name || '').trim();
	if (!name) fail(400, 'Nom de fichier manquant.');

	const folderId = ensureFolderPath(ownerId, input.parentFolderId, segments);
	const extension = path.extname(name).slice(0, 16).replace(/[^a-z0-9.]/gi, '');
	const storageName = `${randomUUID()}${extension}`;
	const id = randomUUID();

	await saveFile(storageName, input.data);
	try {
		db.prepare(
			`INSERT INTO files (id, owner_id, name, storage_name, size, mime_type, folder_id, category_id, content_hash)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
		).run(
			id,
			ownerId,
			name.slice(0, 255),
			storageName,
			input.data.byteLength,
			resolveMimeType(name, input.mimeType),
			folderId,
			input.categoryId,
			contentHash
		);
	} catch (error) {
		await deletePhysicalFiles([storageName]);
		throw error;
	}
	return { file: getFile(ownerId, id) as FileItem, duplicate: false };
}

export async function storeUpload(ownerId: string, input: UploadInput): Promise<FileItem> {
	return (await storeUploadResult(ownerId, input)).file;
}

/* ------------------------------------------------------------------ deletion */

interface BulkPlan {
	storageNames: string[];
	files: number;
	folders: number;
}

function buildBulkPlan(ownerId: string, targets: BulkTargets): BulkPlan {
	const db = getDb();
	const { fileIds, folderIds } = targets;

	if (fileIds.length) {
		const owned = db
			.prepare(`SELECT id FROM files WHERE owner_id = ? AND id IN (${placeholders(fileIds.length)})`)
			.all(ownerId, ...fileIds);
		if (owned.length !== fileIds.length) fail(403, "Certains fichiers n'appartiennent pas à votre compte.");
	}
	if (folderIds.length) {
		const owned = db
			.prepare(`SELECT id FROM folders WHERE owner_id = ? AND id IN (${placeholders(folderIds.length)})`)
			.all(ownerId, ...folderIds);
		if (owned.length !== folderIds.length) fail(403, "Certains dossiers n'appartiennent pas à votre compte.");
	}

	const storageNames: string[] = [];
	if (fileIds.length) {
		const rows = db
			.prepare(
				`SELECT storage_name FROM files WHERE owner_id = ? AND id IN (${placeholders(fileIds.length)})`
			)
			.all(ownerId, ...fileIds) as { storage_name: string }[];
		storageNames.push(...rows.map((row) => row.storage_name));
	}

	let subtreeIds: string[] = [];
	if (folderIds.length) {
		const rows = db
			.prepare(
				`WITH RECURSIVE sub(id) AS (
					SELECT id FROM folders WHERE owner_id = ? AND id IN (${placeholders(folderIds.length)})
					UNION
					SELECT f.id FROM folders f JOIN sub ON f.parent_id = sub.id WHERE f.owner_id = ?
				)
				SELECT id FROM sub`
			)
			.all(ownerId, ...folderIds, ownerId) as { id: string }[];
		subtreeIds = rows.map((row) => row.id);
		if (subtreeIds.length) {
			const files = db
				.prepare(
					`SELECT storage_name FROM files WHERE owner_id = ? AND folder_id IN (${placeholders(subtreeIds.length)})`
				)
				.all(ownerId, ...subtreeIds) as { storage_name: string }[];
			storageNames.push(...files.map((row) => row.storage_name));
		}
	}

	return { storageNames, files: storageNames.length, folders: subtreeIds.length };
}

/** Counts what a deletion would remove, without removing anything. */
export function countBulk(ownerId: string, targets: BulkTargets): { files: number; folders: number } {
	const plan = buildBulkPlan(ownerId, targets);
	return { files: plan.files, folders: plan.folders };
}

/** Removes selected files and folders, including sub-folders and disk files. */
export async function bulkDelete(
	ownerId: string,
	targets: BulkTargets
): Promise<{ files: number; folders: number }> {
	const plan = buildBulkPlan(ownerId, targets);

	// Disk first: the rows hold the only reference to the physical names.
	await deletePhysicalFiles(plan.storageNames);

	const db = getDb();
	const removeFiles = db.prepare(
		`DELETE FROM files WHERE owner_id = ? AND id IN (${placeholders(Math.max(targets.fileIds.length, 1))})`
	);
	const removeFolders = db.prepare(
		`DELETE FROM folders WHERE owner_id = ? AND id IN (${placeholders(Math.max(targets.folderIds.length, 1))})`
	);
	db.transaction(() => {
		if (targets.fileIds.length) removeFiles.run(ownerId, ...targets.fileIds);
		if (targets.folderIds.length) removeFolders.run(ownerId, ...targets.folderIds);
	})();

	return { files: plan.files, folders: plan.folders };
}

export function bulkAssignCategory(
	ownerId: string,
	targets: BulkTargets,
	categoryId: string | null
): { files: number; folders: number } {
	if (categoryId) assertCategory(ownerId, categoryId);
	const plan = buildBulkPlan(ownerId, targets);
	const db = getDb();
	const updateFiles = db.prepare(
		`UPDATE files SET category_id = ? WHERE owner_id = ? AND id IN (${placeholders(Math.max(targets.fileIds.length, 1))})`
	);
	const updateFolders = db.prepare(
		`UPDATE folders SET category_id = ? WHERE owner_id = ? AND id IN (${placeholders(Math.max(targets.folderIds.length, 1))})`
	);
	db.transaction(() => {
		if (targets.fileIds.length) updateFiles.run(categoryId, ownerId, ...targets.fileIds);
		if (targets.folderIds.length) updateFolders.run(categoryId, ownerId, ...targets.folderIds);
	})();
	return { files: targets.fileIds.length, folders: plan.folders };
}

/* ------------------------------------------------------------------ archives */

export interface ArchiveEntry {
	/** Path inside the ZIP, with forward slashes. */
	path: string;
	storageName: string;
}

export interface Archive {
	/** Name without the .zip extension. */
	name: string;
	entries: ArchiveEntry[];
}

function safeSegment(name: string): string {
	const cleaned = name
		.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
		.trim()
		.slice(0, 120);
	return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : 'sans-nom';
}

function joinPath(prefix: string, name: string): string {
	return prefix ? `${prefix}/${name}` : name;
}

function walkFolderTree(folderId: string, prefix: string, entries: ArchiveEntry[]): void {
	const db = getDb();
	const files = db
		.prepare('SELECT name, storage_name FROM files WHERE folder_id = ? ORDER BY name COLLATE NOCASE')
		.all(folderId) as { name: string; storage_name: string }[];
	for (const file of files) {
		entries.push({ path: joinPath(prefix, safeSegment(file.name)), storageName: file.storage_name });
	}
	const folders = db
		.prepare('SELECT id, name FROM folders WHERE parent_id = ? ORDER BY name COLLATE NOCASE')
		.all(folderId) as { id: string; name: string }[];
	for (const folder of folders) {
		walkFolderTree(folder.id, joinPath(prefix, safeSegment(folder.name)), entries);
	}
}

/** Adds a number when two entries would share the same path. */
function dedupePaths(entries: ArchiveEntry[]): ArchiveEntry[] {
	const taken = new Set<string>();
	return entries.map((entry) => {
		let candidate = entry.path;
		if (taken.has(candidate)) {
			const dot = candidate.lastIndexOf('.');
			const base = dot > 0 ? candidate.slice(0, dot) : candidate;
			const extension = dot > 0 ? candidate.slice(dot) : '';
			let counter = 2;
			while (taken.has(candidate)) {
				candidate = `${base} (${counter})${extension}`;
				counter += 1;
			}
		}
		taken.add(candidate);
		return { ...entry, path: candidate };
	});
}

/** Files and folders to download, folder trees included. */
export function buildArchive(ownerId: string, targets: BulkTargets): Archive {
	const db = getDb();
	const fileIds = [...new Set(targets.fileIds)];
	const folderIds = [...new Set(targets.folderIds)];
	if (fileIds.length === 0 && folderIds.length === 0) fail(400, 'Aucun élément à télécharger.');

	const files = fileIds.length
		? (db
				.prepare(
					`SELECT id, name, storage_name FROM files WHERE owner_id = ? AND id IN (${placeholders(fileIds.length)})`
				)
				.all(ownerId, ...fileIds) as { id: string; name: string; storage_name: string }[])
		: [];
	if (files.length !== fileIds.length) fail(403, "Certains fichiers n'appartiennent pas à votre compte.");

	const folders = folderIds.length
		? (db
				.prepare(`SELECT id, name FROM folders WHERE owner_id = ? AND id IN (${placeholders(folderIds.length)})`)
				.all(ownerId, ...folderIds) as { id: string; name: string }[])
		: [];
	if (folders.length !== folderIds.length) fail(403, "Certains dossiers n'appartiennent pas à votre compte.");

	// A single folder downloads with its own name, its content at the root of the ZIP.
	if (folders.length === 1 && files.length === 0) {
		const entries: ArchiveEntry[] = [];
		walkFolderTree(folders[0].id, '', entries);
		return { name: safeSegment(folders[0].name), entries: dedupePaths(entries) };
	}

	const entries: ArchiveEntry[] = [];
	for (const folder of folders) walkFolderTree(folder.id, safeSegment(folder.name), entries);
	for (const file of files) {
		entries.push({ path: safeSegment(file.name), storageName: file.storage_name });
	}
	return { name: 'Mon-drive', entries: dedupePaths(entries) };
}

/** Archive of a shared folder, viewed from a sub-folder. */
export function buildShareArchive(token: string, subFolderId: string | null): Archive | null {
	const view = getShareView(token, subFolderId);
	if (!view) return null;
	if (view.kind === 'file' && view.file) {
		const storageName = getStorageName(view.file.id);
		if (!storageName) return null;
		return {
			name: safeSegment(view.file.name),
			entries: [{ path: safeSegment(view.file.name), storageName }]
		};
	}
	if (!view.folder) return null;
	const entries: ArchiveEntry[] = [];
	walkFolderTree(view.folder.id, '', entries);
	return { name: safeSegment(view.folder.name), entries: dedupePaths(entries) };
}

/* -------------------------------------------------------------------- shares */

export interface ShareRecord extends ShareLink {
	owner_id: string;
}

export function createShare(ownerId: string, fileId: string | null, folderId: string | null): ShareLink {
	const db = getDb();
	if ((fileId && folderId) || (!fileId && !folderId)) fail(400, 'Indiquez un fichier ou un dossier.');
	if (fileId && !getFile(ownerId, fileId)) fail(404, 'Fichier introuvable.');
	if (folderId) assertFolder(ownerId, folderId);

	const existing = db
		.prepare('SELECT id, token, file_id, folder_id FROM shares WHERE owner_id = ? AND file_id IS ? AND folder_id IS ?')
		.get(ownerId, fileId, folderId) as ShareLink | undefined;
	if (existing) return existing;

	const share: ShareLink = {
		id: randomUUID(),
		token: randomBytes(18).toString('base64url'),
		file_id: fileId,
		folder_id: folderId
	};
	db.prepare('INSERT INTO shares (id, token, owner_id, file_id, folder_id) VALUES (?, ?, ?, ?, ?)').run(
		share.id,
		share.token,
		ownerId,
		share.file_id,
		share.folder_id
	);
	return share;
}

export function revokeShare(ownerId: string, shareId: string): void {
	const result = getDb().prepare('DELETE FROM shares WHERE id = ? AND owner_id = ?').run(shareId, ownerId);
	if (result.changes === 0) fail(404, 'Lien de partage introuvable.');
}

export function getShareToken(ownerId: string, fileId: string | null, folderId: string | null): ShareLink | null {
	return (
		(getDb()
			.prepare(
				'SELECT id, token, file_id, folder_id FROM shares WHERE owner_id = ? AND file_id IS ? AND folder_id IS ?'
			)
			.get(ownerId, fileId, folderId) as ShareLink | undefined) ?? null
	);
}

function findShare(token: string): ShareRecord | null {
	return (
		(getDb()
			.prepare('SELECT id, token, owner_id, file_id, folder_id FROM shares WHERE token = ?')
			.get(token) as ShareRecord | undefined) ?? null
	);
}

function isInSubtree(rootFolderId: string, candidateId: string): boolean {
	return Boolean(
		getDb()
			.prepare(
				`WITH RECURSIVE sub(id) AS (
					SELECT id FROM folders WHERE id = ?
					UNION ALL
					SELECT f.id FROM folders f JOIN sub ON f.parent_id = sub.id
				)
				SELECT 1 FROM sub WHERE id = ?`
			)
			.get(rootFolderId, candidateId)
	);
}

export interface ShareView {
	kind: 'file' | 'folder';
	root: Folder | null;
	file: FileItem | null;
	folder: Folder | null;
	breadcrumb: { id: string; name: string }[];
	folders: Folder[];
	files: FileItem[];
}

/** Public view of a share, optionally inside a shared folder. */
export function getShareView(token: string, subFolderId: string | null): ShareView | null {
	const db = getDb();
	const share = findShare(token);
	if (!share) return null;

	if (share.file_id) {
		const file = db.prepare(`SELECT ${FILE_COLUMNS} FROM files WHERE id = ?`).get(share.file_id) as
			| FileItem
			| undefined;
		if (!file) return null;
		return { kind: 'file', root: null, file, folder: null, breadcrumb: [], folders: [], files: [] };
	}

	const root = db
		.prepare(`SELECT ${FOLDER_COLUMNS} FROM folders WHERE id = ?`)
		.get(share.folder_id) as Folder | undefined;
	if (!root) return null;

	let folder = root;
	let breadcrumb: { id: string; name: string }[] = [];
	if (subFolderId) {
		if (!isInSubtree(root.id, subFolderId)) return null;
		const target = db
			.prepare(`SELECT ${FOLDER_COLUMNS} FROM folders WHERE id = ?`)
			.get(subFolderId) as Folder | undefined;
		if (!target) return null;
		folder = target;
		const chain: { id: string; name: string }[] = [];
		let current: string | null = target.id;
		let guard = 0;
		while (current && current !== root.id && guard++ < 200) {
			const row = db.prepare('SELECT id, name, parent_id FROM folders WHERE id = ?').get(current) as
				| { id: string; name: string; parent_id: string | null }
				| undefined;
			if (!row) break;
			chain.push({ id: row.id, name: row.name });
			current = row.parent_id;
		}
		breadcrumb = chain.reverse();
	}

	return {
		kind: 'folder',
		root,
		file: null,
		folder,
		breadcrumb,
		folders: db
			.prepare(`SELECT ${FOLDER_COLUMNS} FROM folders WHERE parent_id = ? ORDER BY name COLLATE NOCASE`)
			.all(folder.id) as Folder[],
		files: db
			.prepare(`SELECT ${FILE_COLUMNS} FROM files WHERE folder_id = ? ORDER BY name COLLATE NOCASE`)
			.all(folder.id) as FileItem[]
	};
}

export function getSharedFile(token: string, fileId: string): FileItem | null {
	const db = getDb();
	const share = findShare(token);
	if (!share) return null;

	const file = db.prepare(`SELECT ${FILE_COLUMNS} FROM files WHERE id = ?`).get(fileId) as FileItem | undefined;
	if (!file) return null;

	if (share.file_id) return share.file_id === file.id ? file : null;
	if (!share.folder_id) return null;
	if (!file.folder_id) return null;
	return isInSubtree(share.folder_id, file.folder_id) ? file : null;
}
