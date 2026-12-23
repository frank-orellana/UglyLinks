import { defineConfig } from 'vite';

export default defineConfig({
	publicDir: false,
	build: {
		target: 'es2022',
		emptyOutDir: false,
		lib: {
			entry: 'src/content.ts',
			formats: ['iife'],
			name: 'UglyLinks',
			fileName: () => 'content.js',
		},
	},
});
