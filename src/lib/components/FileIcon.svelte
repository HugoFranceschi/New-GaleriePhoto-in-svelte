<script lang="ts">
	import { FileArchive, FileAudio, FileText, FileVideo, Image, File as FileIconBase, FileType } from '@lucide/svelte';
	import type { FileKind } from '#lib/format.ts';

	let { kind, size = 'md' }: { kind: FileKind; size?: 'sm' | 'md' } = $props();

	const className = $derived(size === 'sm' ? 'h-4 w-4' : 'h-5 w-5');
</script>

{#if kind === 'image'}
	<Image class="{className} shrink-0 text-violet-500" />
{:else if kind === 'pdf'}
	<FileType class="{className} shrink-0 text-red-500" />
{:else if kind === 'video'}
	<FileVideo class="{className} shrink-0 text-sky-500" />
{:else if kind === 'audio'}
	<FileAudio class="{className} shrink-0 text-pink-500" />
{:else if kind === 'archive'}
	<FileArchive class="{className} shrink-0 text-amber-600" />
{:else if kind === 'text'}
	<FileText class="{className} shrink-0 text-slate-500 dark:text-neutral-400" />
{:else}
	<FileIconBase class="{className} shrink-0 text-slate-400 dark:text-neutral-500" />
{/if}
