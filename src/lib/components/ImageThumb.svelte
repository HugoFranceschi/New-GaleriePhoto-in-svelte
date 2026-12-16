<script lang="ts">
	import FileIcon from './FileIcon.svelte';

	let {
		src,
		alt,
		size = 'md',
		class: className = ''
	}: { src: string; alt: string; size?: 'sm' | 'md'; class?: string } = $props();

	let failed = $state(false);
</script>

{#if failed}
	<FileIcon kind="image" {size} />
{:else}
	<img {src} {alt} loading="lazy" decoding="async" onerror={() => (failed = true)} class={className} />
{/if}
