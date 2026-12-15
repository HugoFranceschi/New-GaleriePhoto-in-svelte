import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit({ preprocess: vitePreprocess(), adapter: adapter() })],
	test: {
		environment: 'node',
		include: ['tests/**/*.test.ts']
	},
	server: {
		host: '0.0.0.0',
		port: 80,
		allowedHosts: [
			'l1rgf0l1wqa.shares.zrok.io',
			'galerie.shares.zrok.io'
		]
	}
});
