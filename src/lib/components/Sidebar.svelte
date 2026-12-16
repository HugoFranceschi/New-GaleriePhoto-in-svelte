<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { FolderClosed, HardDrive, LogOut, Menu, Plus, Trash2, X } from '@lucide/svelte';
	import type { Category, User } from '#lib/types.ts';
	import { pushToast } from '#lib/toasts.svelte.ts';
	import ThemeToggle from './ThemeToggle.svelte';

	let { user, categories }: { user: User; categories: Category[] } = $props();

	const activeCategory = $derived(page.url.searchParams.get('category'));
	const onRoot = $derived(page.url.pathname === '/' && !activeCategory);

	let drawer = $state(false);
	let creating = $state(false);
	let name = $state('');
	let color = $state('#3b82f6');
	let busy = $state(false);

	// The mobile menu closes on every navigation.
	$effect(() => {
		page.url.pathname;
		page.url.searchParams;
		drawer = false;
	});

	async function save() {
		if (busy) return;
		busy = true;
		try {
			const res = await fetch('/api/categories', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name, color })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) {
				pushToast(body.message ?? 'Création impossible.', 'error');
				return;
			}
			name = '';
			creating = false;
			await invalidateAll();
			pushToast('Catégorie créée.', 'success');
		} finally {
			busy = false;
		}
	}

	async function remove(category: Category) {
		if (!confirm(`Supprimer la catégorie « ${category.name} » ? Les éléments seront conservés.`)) return;
		const res = await fetch('/api/categories', {
			method: 'DELETE',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ id: category.id })
		});
		const body = await res.json().catch(() => ({}));
		if (!res.ok) {
			pushToast(body.message ?? 'Suppression impossible.', 'error');
			return;
		}
		await invalidateAll();
		if (activeCategory === category.id) {
			location.href = '/';
		}
		pushToast('Catégorie supprimée.', 'success');
	}
</script>

{#snippet nav()}
	<nav class="flex-1 overflow-y-auto px-2 py-3">
		<a
			href="/"
			onclick={() => (drawer = false)}
			class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium {onRoot
				? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
				: 'text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900'}"
		>
			<FolderClosed class="h-4 w-4" />
			Tous les fichiers
		</a>

		<div class="mt-5 flex items-center justify-between px-3">
			<span class="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-neutral-500">Catégories</span>
			<button
				onclick={() => (creating = !creating)}
				class="rounded p-0.5 text-slate-400 dark:text-neutral-500 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-700 dark:hover:text-neutral-200"
				title="Nouvelle catégorie"
				aria-label="Nouvelle catégorie"
			>
				{#if creating}<X class="h-4 w-4" />{:else}<Plus class="h-4 w-4" />{/if}
			</button>
		</div>

		{#if creating}
			<form
				class="mt-2 space-y-2 rounded-lg border border-slate-200 dark:border-neutral-800 p-2"
				onsubmit={(event) => {
					event.preventDefault();
					save();
				}}
			>
				<input
					bind:value={name}
					placeholder="Nom de la catégorie"
					class="w-full rounded-md border border-slate-300 dark:border-neutral-700 px-2 py-1 text-sm outline-none focus:border-blue-500"
				/>
				<div class="flex items-center gap-2">
					<input
						type="color"
						bind:value={color}
						class="h-7 w-9 cursor-pointer rounded border border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-950 p-0.5"
						aria-label="Couleur"
					/>
					<button
						type="submit"
						disabled={busy}
						class="flex-1 rounded-md bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
					>
						Créer
					</button>
				</div>
			</form>
		{/if}

		<div class="mt-1 space-y-0.5">
			{#each categories as category (category.id)}
				<div
					class="group flex items-center gap-1 rounded-lg pr-1 {activeCategory === category.id
						? 'bg-blue-50 dark:bg-blue-500/15'
						: 'hover:bg-slate-50 dark:hover:bg-neutral-900'}"
				>
					<a
						href="/?category={category.id}"
						onclick={() => (drawer = false)}
						class="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-sm {activeCategory === category.id
							? 'font-medium text-blue-700 dark:text-blue-300'
							: 'text-slate-700 dark:text-neutral-200'}"
					>
						<span
							class="h-2.5 w-2.5 shrink-0 rounded-full"
							style="background-color: {category.color}"
						></span>
						<span class="truncate">{category.name}</span>
					</a>
					<button
						onclick={() => remove(category)}
						class="rounded p-1 text-slate-300 dark:text-neutral-600 opacity-100 transition hover:bg-white dark:hover:bg-neutral-900 hover:text-red-600 md:opacity-0 md:group-hover:opacity-100"
						title="Supprimer la catégorie"
						aria-label="Supprimer {category.name}"
					>
						<Trash2 class="h-3.5 w-3.5" />
					</button>
				</div>
			{/each}
		</div>
	</nav>

	<div class="border-t border-slate-200 dark:border-neutral-800 p-3">
		<p class="truncate text-sm font-medium text-slate-800 dark:text-neutral-100">{user.name}</p>
		<p class="mb-2 truncate text-xs text-slate-500 dark:text-neutral-400">{user.email}</p>
		<div class="mb-1">
			<ThemeToggle class="w-full" />
		</div>
		<form method="POST" action="/logout">
			<button
				type="submit"
				class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-600 dark:text-neutral-300 hover:bg-slate-50 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-neutral-100"
			>
				<LogOut class="h-4 w-4" /> Se déconnecter
			</button>
		</form>
	</div>
{/snippet}

<!-- Mobile top bar -->
<header
	class="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-4 py-3 md:hidden"
>
	<a href="/" class="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
		<HardDrive class="h-5 w-5 text-blue-600 dark:text-blue-400" />
		<span class="font-semibold">Mon Drive</span>
	</a>
	<button
		onclick={() => (drawer = true)}
		class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-neutral-200 hover:bg-slate-50 dark:hover:bg-neutral-900"
		aria-label="Ouvrir le menu"
		aria-expanded={drawer}
	>
		<Menu class="h-4 w-4" /> Menu
	</button>
</header>

<!-- Mobile drawer -->
{#if drawer}
	<div class="fixed inset-0 z-50 flex md:hidden">
		<div
			class="absolute inset-0 bg-black/60"
			role="presentation"
			onclick={() => (drawer = false)}
		></div>
		<aside
			class="relative flex h-full w-72 max-w-[85%] flex-col border-r border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-xl"
			aria-label="Navigation"
		>
			<div class="flex items-center justify-between border-b border-slate-100 dark:border-neutral-800 px-4 py-3">
				<span class="flex items-center gap-2 text-slate-900 dark:text-neutral-100">
					<HardDrive class="h-5 w-5 text-blue-600 dark:text-blue-400" />
					<span class="font-semibold">Mon Drive</span>
				</span>
				<button
					onclick={() => (drawer = false)}
					class="rounded p-1.5 text-slate-400 dark:text-neutral-500 hover:bg-slate-100 dark:hover:bg-neutral-900"
					aria-label="Fermer le menu"
				>
					<X class="h-5 w-5" />
				</button>
			</div>
			{@render nav()}
		</aside>
	</div>
{/if}

<!-- Desktop sidebar -->
<aside class="hidden w-64 shrink-0 flex-col border-r border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 md:flex">
	<div class="flex items-center gap-2 border-b border-slate-100 dark:border-neutral-800 px-4 py-4 text-slate-900 dark:text-neutral-100">
		<HardDrive class="h-5 w-5 text-blue-600 dark:text-blue-400" />
		<span class="font-semibold">Mon Drive</span>
	</div>
	{@render nav()}
</aside>
