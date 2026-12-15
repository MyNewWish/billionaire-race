import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base so the build works under the GitHub Pages project path.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // Agent worktrees live under .claude/; don't run their copies of the tests.
  test: { exclude: [...configDefaults.exclude, '.claude/**'] },
})
