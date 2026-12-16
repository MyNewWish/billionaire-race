import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base so the build works under the GitHub Pages project path.
export default defineConfig({
  base: './',
  // The bundled Baseline makes the one chunk ~540 KB (~190 KB gz); that is expected.
  build: { chunkSizeWarningLimit: 1000 },
  plugins: [react(), tailwindcss()],
  // Agent worktrees live under .claude/; don't run their copies of the tests.
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
})
