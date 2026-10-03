// Serves the static Storybook build for the visual suite. Local only: binds 127.0.0.1.
import { join, normalize } from "node:path"

const root = join(import.meta.dirname, "..", "..", "storybook-static")
const port = Number(process.env.PORT ?? 6107)

Bun.serve({
	hostname: "127.0.0.1",
	port,
	async fetch(request) {
		const path = normalize(decodeURIComponent(new URL(request.url).pathname)).replace(
			/^(\.\.[/\\])+/,
			"",
		)
		const file = Bun.file(join(root, path.endsWith("/") ? `${path}index.html` : path))
		return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 })
	},
})

console.log(`storybook-static on http://127.0.0.1:${port}`)
