import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'src/export/generated',
    emptyOutDir: true,
    minify: 'esbuild',
    target: 'es2022',
    lib: {
      entry: 'src/export/standaloneRuntime.ts',
      name: 'LdjStandalonePlayer',
      formats: ['iife'],
      fileName: () => 'playerRuntime.iife.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
