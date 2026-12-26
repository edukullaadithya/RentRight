import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { aiPlugin } from './server/ai';
import { apiPlugin } from './server/api';

export default defineConfig(({ mode }) => ({
  // '' loads every variable, but only VITE_/NEXT_PUBLIC_ ones reach the browser bundle;
  // GEMINI_API_KEY is used by the server-side AI proxy only.
  plugins: [react(), tailwindcss(), apiPlugin(), aiPlugin(loadEnv(mode, process.cwd(), ''))],
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
}));
