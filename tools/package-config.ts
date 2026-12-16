import { defineConfig } from 'vite-plus';

export function packageConfig(cli = false) {
  return defineConfig({
    pack: {
      entry: cli ? { index: 'src/index.ts', cli: 'bin/cli.js' } : { index: 'src/index.ts' },
      format: 'esm',
      dts: true,
      fixedExtension: false,
      sourcemap: cli,
      target: 'es2022',
      platform: cli ? 'node' : 'neutral',
    },
    test: {
      globals: true,
      environment: cli ? 'node' : 'jsdom',
      include: ['src/**/*.spec.ts', 'src/**/*.test.ts'],
      coverage: { reporter: ['cobertura', 'html'] },
    },
  });
}
