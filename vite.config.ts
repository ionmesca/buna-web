import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from "vite"
import { upstreamFrom } from "./api/auth/[...path].ts"

/**
 * The dev and preview servers' `/api/auth`, doing what the Vercel function does in production
 * (api/auth/[...path].ts): pass Better Auth requests to the Convex site, naming this origin only in
 * `x-better-auth-forwarded-*`, so the session cookie lands on localhost.
 */
function authProxy(): Plugin {
	return {
		name: "buna-auth-proxy",
		config(_, { mode }) {
			const proxy = authProxyFor(mode)
			return { server: { proxy }, preview: { proxy } }
		},
	}
}

function authProxyFor(mode: string): Record<string, ProxyOptions> {
	const upstream = upstreamFrom(loadEnv(mode, process.cwd(), ["VITE_", "BUNA_"]))
	if (!upstream) return {}
	return {
		"/api/auth": {
			target: upstream,
			changeOrigin: true,
			configure(proxy) {
				proxy.on("proxyReq", (outgoing, incoming) => {
					for (const name of outgoing.getHeaderNames())
						if (name.startsWith("x-forwarded-")) outgoing.removeHeader(name)
					outgoing.setHeader("x-better-auth-forwarded-host", incoming.headers.host ?? "localhost")
					outgoing.setHeader("x-better-auth-forwarded-proto", "http")
				})
			},
		},
	}
}

// Route generation options live in tsr.config.json, shared with scripts/check-generated.ts.
export default defineConfig({
	plugins: [tanstackRouter(), react(), tailwindcss(), authProxy()],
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
		// A dynamic import preloads the chunks its module needs, but not that module itself: a fetch
		// that failed through a preload link stays failed for the page's life (Safari), while one
		// import() made can be asked for again (src/shell/deferred.tsx, the icon catalogue). The
		// module's own fetch starts on the same tick either way. scripts/check-dist.ts holds this.
		modulePreload: {
			resolveDependencies: (file, deps) => deps.filter((dep) => dep !== file),
		},
		rolldownOptions: {
			output: {
				sourcemapExcludeSources: true,
				codeSplitting: {
					groups: [
						{
							name: "framework",
							test: /node_modules[\\/](react|react-dom|scheduler|use-sync-external-store|@tanstack[\\/](react-router|router-core|history|store|react-store)|convex|better-auth|@better-auth|better-call|@better-fetch|@convex-dev[\\/]better-auth|nanostores|defu|zod|cn)[\\/]/,
						},
						// Everything else the first screen needs, in one chunk. Left alone, Rolldown gives each
						// module that the first load shares with a lazy room a little chunk of its own (about 30
						// of them), and each pays its own compression and import overhead: together about 8 KB
						// gzip. Only modules the entry imports statically match, so nothing lazy moves up front,
						// and their own imports are either here or in framework, so the chunks load in order.
						{ name: "app", tags: ["$initial"], includeDependenciesRecursively: false },
					],
				},
			},
		},
	},
})
