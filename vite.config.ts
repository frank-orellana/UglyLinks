import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// Popup, options page and background worker. The content script is built
// separately (vite.content.config.ts) because it can't be an ES module.
export default defineConfig({
	base: '',
	plugins: [vue()],
	build: {
		target: 'es2022',
		modulePreload: false,
		rollupOptions: {
			input: {
				popup: 'popup.html',
				options: 'options.html',
				background: 'src/background.ts',
			},
			output: { entryFileNames: '[name].js' },
		},
	},
});
