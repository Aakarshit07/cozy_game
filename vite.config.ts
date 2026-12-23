import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({ define: { __VERSION__: JSON.stringify(process.env.npm_package_version) }, plugins: [viteSingleFile()] })
