// Used only by "vite build src/component-library/gallery", which does not read the app's config.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({ plugins: [react()] });
