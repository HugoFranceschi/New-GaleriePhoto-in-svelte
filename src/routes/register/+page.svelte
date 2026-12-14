<script lang="ts">
	import { HardDrive } from '@lucide/svelte';

	let { form } = $props();
</script>

<div class="flex min-h-screen items-center justify-center px-4">
	<div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
		<div class="mb-6 flex items-center gap-2 text-slate-900">
			<HardDrive class="h-6 w-6 text-blue-600" />
			<span class="text-lg font-semibold">Mon Drive</span>
		</div>
		<h1 class="mb-1 text-xl font-semibold text-slate-900">Créer un compte</h1>
		<p class="mb-6 text-sm text-slate-500">Vos fichiers restent sur votre machine.</p>

		{#if form?.message}
			<p class="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{form.message}</p>
		{/if}

		<form method="POST" class="space-y-4">
			<label class="block text-sm font-medium text-slate-700">
				Nom
				<input
					name="name"
					required
					autocomplete="name"
					value={form?.name ?? ''}
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
				/>
			</label>
			<label class="block text-sm font-medium text-slate-700">
				Email
				<input
					name="email"
					type="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
				/>
			</label>
			<label class="block text-sm font-medium text-slate-700">
				Mot de passe
				<input
					name="password"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
				/>
				<span class="mt-1 block text-xs font-normal text-slate-500">8 caractères minimum.</span>
			</label>
			<button
				type="submit"
				class="w-full rounded-lg bg-blue-600 px-4 py-2 font-medium text-white transition hover:bg-blue-700"
			>
				Créer mon compte
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-slate-500">
			Déjà un compte ?
			<a href="/login" class="font-medium text-blue-600 hover:underline">Se connecter</a>
		</p>
	</div>
</div>
