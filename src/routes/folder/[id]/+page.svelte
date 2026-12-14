<script lang="ts">
	import Explorer from '#lib/components/Explorer.svelte';

	let { data } = $props();
</script>

<Explorer {data} />
