export interface User {
	id: string;
	email: string;
	name: string;
}

export interface Category {
	id: string;
	name: string;
	color: string;
}

export interface Folder {
	id: string;
	name: string;
	parent_id: string | null;
	category_id: string | null;
	created_at: string;
}

export interface FileItem {
	id: string;
	name: string;
	size: number;
	mime_type: string;
	folder_id: string | null;
	category_id: string | null;
	created_at: string;
}

export interface FileRecord extends FileItem {
	owner_id: string;
	storage_name: string;
}

export interface BreadcrumbItem {
	id: string | null;
	name: string;
}

export interface ShareLink {
	id: string;
	token: string;
	file_id: string | null;
	folder_id: string | null;
}

export interface BulkTargets {
	fileIds: string[];
	folderIds: string[];
}

export interface UploadItem {
	id: string;
	label: string;
	status: 'pending' | 'running' | 'done' | 'error';
	message?: string;
}

export interface ExplorerData {
	folders: Folder[];
	files: FileItem[];
	folderId: string | null;
	breadcrumb: BreadcrumbItem[];
	categoryId: string | null;
	categories: Category[];
}
