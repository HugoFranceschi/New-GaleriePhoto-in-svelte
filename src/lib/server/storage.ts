import fs from 'node:fs';
import path from 'node:path';

let uploadDir = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve('uploads');

/** Used by tests to point the storage at a temporary folder. */
export function setUploadDir(dir: string): void {
	uploadDir = path.resolve(dir);
}

export function getUploadDir(): string {
	return uploadDir;
}

export function ensureUploadDir(): string {
	fs.mkdirSync(uploadDir, { recursive: true });
	return uploadDir;
}

export function physicalPath(storageName: string): string {
	return path.join(uploadDir, path.basename(storageName));
}

export async function saveFile(storageName: string, data: Uint8Array): Promise<void> {
	ensureUploadDir();
	await fs.promises.writeFile(physicalPath(storageName), data);
}

export async function readFile(storageName: string): Promise<Uint8Array> {
	return new Uint8Array(await fs.promises.readFile(physicalPath(storageName)));
}

/** Removes the given physical files. A missing file is not an error. */
export async function deletePhysicalFiles(storageNames: string[]): Promise<void> {
	await Promise.all(
		storageNames.map(async (name) => {
			try {
				await fs.promises.unlink(physicalPath(name));
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
			}
		})
	);
}
