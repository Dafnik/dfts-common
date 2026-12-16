import { defineConfig } from 'vite-plus';

export default defineConfig({
  fmt: {
    printWidth: 140,
    singleQuote: true,
    ignorePatterns: ['**/CHANGELOG.md', 'pnpm-lock.yaml', '.changeset/*.md', 'coverage/**', '**/dist/**', 'tmp/**'],
  },
  lint: {
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ['**/dist/**', 'coverage/**', 'tmp/**'],
  },
});
