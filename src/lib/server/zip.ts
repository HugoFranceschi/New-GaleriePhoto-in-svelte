export interface ZipEntry {
	/** Path inside the archive, with forward slashes. */
	path: string;
	data: Uint8Array;
}

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
	let value = index;
	for (let bit = 0; bit < 8; bit += 1) {
		value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
	}
	CRC_TABLE[index] = value >>> 0;
}

export function crc32(data: Uint8Array): number {
	let crc = 0xffffffff;
	for (let index = 0; index < data.length; index += 1) {
		crc = CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; date: number } {
	const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
	const day = (((date.getFullYear() - 1980) & 0x7f) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
	return { time: time & 0xffff, date: day & 0xffff };
}

/**
 * Builds a ZIP archive without compression (method "store").
 * Text is flagged UTF-8 so accented file names stay readable.
 */
export function createZip(entries: ZipEntry[], now = new Date()): Uint8Array {
	const encoder = new TextEncoder();
	const { time, date } = dosDateTime(now);
	const names = entries.map((entry) => encoder.encode(entry.path.replace(/\\/g, '/').replace(/^\/+/, '')));
	const crcs = entries.map((entry) => crc32(entry.data));

	const localSize = entries.reduce(
		(sum, entry, index) => sum + 30 + names[index].length + entry.data.length,
		0
	);
	const centralSize = names.reduce((sum, name) => sum + 46 + name.length, 0);

	const buffer = new Uint8Array(localSize + centralSize + 22);
	const view = new DataView(buffer.buffer);
	const offsets: number[] = [];
	let offset = 0;

	entries.forEach((entry, index) => {
		offsets.push(offset);
		view.setUint32(offset, 0x04034b50, true);
		view.setUint16(offset + 4, 20, true);
		view.setUint16(offset + 6, 0x0800, true);
		view.setUint16(offset + 8, 0, true);
		view.setUint16(offset + 10, time, true);
		view.setUint16(offset + 12, date, true);
		view.setUint32(offset + 14, crcs[index], true);
		view.setUint32(offset + 18, entry.data.length, true);
		view.setUint32(offset + 22, entry.data.length, true);
		view.setUint16(offset + 26, names[index].length, true);
		view.setUint16(offset + 28, 0, true);
		buffer.set(names[index], offset + 30);
		buffer.set(entry.data, offset + 30 + names[index].length);
		offset += 30 + names[index].length + entry.data.length;
	});

	const centralStart = offset;
	entries.forEach((entry, index) => {
		view.setUint32(offset, 0x02014b50, true);
		view.setUint16(offset + 4, 20, true);
		view.setUint16(offset + 6, 20, true);
		view.setUint16(offset + 8, 0x0800, true);
		view.setUint16(offset + 10, 0, true);
		view.setUint16(offset + 12, time, true);
		view.setUint16(offset + 14, date, true);
		view.setUint32(offset + 16, crcs[index], true);
		view.setUint32(offset + 20, entry.data.length, true);
		view.setUint32(offset + 24, entry.data.length, true);
		view.setUint16(offset + 28, names[index].length, true);
		view.setUint32(offset + 42, offsets[index], true);
		buffer.set(names[index], offset + 46);
		offset += 46 + names[index].length;
	});

	view.setUint32(offset, 0x06054b50, true);
	view.setUint16(offset + 8, entries.length, true);
	view.setUint16(offset + 10, entries.length, true);
	view.setUint32(offset + 12, offset - centralStart, true);
	view.setUint32(offset + 16, centralStart, true);

	return buffer;
}
