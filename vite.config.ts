import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({ define: { __VERSION__: JSON.stringify(process.env.npm_package_version) }, plugins: [viteSingleFile()], ...(process.env.PAGE === 'houses' && { build: { rollupOptions: { input: 'houses.html' }, outDir: 'dist-houses' } }) })
