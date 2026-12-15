<script lang="ts">
	import '../app.css';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import ToastHost from '#lib/components/ToastHost.svelte';

	let { data, children } = $props();
</script>

<p>hello</p>
{#if data.user}
	<div class="flex min-h-screen flex-col bg-slate-50 text-slate-800 md:flex-row">
		<Sidebar user={data.user} categories={data.categories} />
		<main class="min-w-0 flex-1">
			{@render children()}
		</main>
	</div>
{:else}
	<div class="min-h-screen bg-slate-50 text-slate-800">
		{@render children()}
	</div>
{/if}

<ToastHost />
