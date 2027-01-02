import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { troubleTag } from "./scripts/lib/trouble-tag.ts"

// Route generation options live in tsr.config.json, shared with scripts/check-generated.ts.
/** The demo's cut-outs are files in the folder that says so (domains/shopping/bag.ts), as on the real host. */
const isCutOut = (file: string) => file.includes("/photos/larder/")

export default defineConfig({
	plugins: [tanstackRouter(), react(), tailwindcss(), troubleTag()],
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
		// The licences of every bundled package, served with the app (THIRD_PARTY_LICENSES.md has the rest).
		license: { fileName: "bundled-licenses.md" },
		// A dynamic import preloads the chunks its module needs, but not that module itself: a fetch
		// that failed through a preload link stays failed for the page's life (Safari), while one
		// import() made can be asked for again (src/shell/deferred.tsx, the icon catalogue). The
		// module's own fetch starts on the same tick either way. scripts/check-dist.ts holds this.
		modulePreload: {
			resolveDependencies: (file, deps) => deps.filter((dep) => dep !== file),
		},
		assetsInlineLimit: (file) => (isCutOut(file) ? false : undefined),
		rolldownOptions: {
			output: {
				sourcemapExcludeSources: true,
				assetFileNames: ({ originalFileNames }) =>
					originalFileNames.some(isCutOut)
						? "assets/larder/[name]-[hash][extname]"
						: "assets/[name]-[hash][extname]",
				codeSplitting: {
					groups: [
						// The packages the app cannot start without. Of zod, only what zod/mini uses: app code
						// parses with zod/mini, and full zod and its JSON Schema converter never ship
						// (check-dist holds the first; WebMCP's schema converter loads with its caller).
						{
							name: "framework",
							test: /node_modules[\\/](?:(?:react|react-dom|scheduler|use-sync-external-store|@tanstack[\\/](?:react-router|router-core|history|store|react-store)|convex|better-auth|@better-auth|better-call|@better-fetch|@convex-dev[\\/]better-auth|nanostores|defu|cn)[\\/]|zod[\\/]v4[\\/](?:mini|core|locales)[\\/](?!to-json-schema|json-schema))/,
						},
						// Everything else the first screen needs, in one chunk. Left alone, Rolldown gives each
						// module that the first load shares with a lazy room a little chunk of its own (about 30
						// of them), and each pays its own compression and import overhead. Only modules the entry
						// imports statically match (`$initial`), and the group does not follow their imports, so
						// nothing lazy moves up front (docs/decisions/2026-10-04-int-bundle.md).
						{ name: "app", tags: ["$initial"], includeDependenciesRecursively: false },
					],
				},
			},
		},
	},
})
