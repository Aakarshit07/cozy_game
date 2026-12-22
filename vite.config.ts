import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// One self-contained HTML file: easy to host, share, and keep as a playable version.
export default defineConfig({ plugins: [viteSingleFile()] })
