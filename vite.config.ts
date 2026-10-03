import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Route generation options live in tsr.config.json, shared with scripts/check-generated.ts.
export default defineConfig({
	plugins: [tanstackRouter(), react(), tailwindcss()],
	resolve: {
		alias: {
			"@": resolve(import.meta.dirname, "src"),
		},
	},
	build: {
		// Shipped on purpose: the app is open source, and scripts/check-dist.ts reads the maps to
		// prove which modules are in each chunk (no fakes, no lazy rooms in the first chunk).
		// The maps carry file names and mappings only, never the source text itself.
		sourcemap: true,
		rolldownOptions: { output: { sourcemapExcludeSources: true } },
	},
})
