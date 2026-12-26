/// <reference types="node" />
// The app's own /api/auth (docs/auth/same-origin.md): a Vercel function that passes every Better
// Auth request to the Convex site, so the session is an HttpOnly cookie on this origin instead of a
// token in localStorage, which Safari erases after seven days without a visit. Self-contained on
// purpose (the function is built apart from the app); tests/auth-proxy.test.ts covers it. Vercel
// type-checks it without tsconfig.node.json, so the reference above names Node's types itself.
// One file with a rewrite in vercel.json, not `api/auth/[...path].ts`: outside Next.js that name takes
// one path segment only, so `/api/auth/convex/token` answered 404.

/** Headers that describe one hop, never forwarded either way. */
const HOP_BY_HOP = [
	"connection",
	"keep-alive",
	"transfer-encoding",
	"upgrade",
	"proxy-connection",
	"te",
	"trailer",
]

/** `.convex.cloud` → `.convex.site`, a local backend's 3210 → 3211 (as src/backend/config.ts). */
export function upstreamFrom(env: Record<string, string | undefined>): string | null {
	const explicit = env.BUNA_AUTH_UPSTREAM?.trim() || env.VITE_CONVEX_SITE_URL?.trim()
	const raw = explicit || env.VITE_CONVEX_URL?.trim()
	if (!raw) return null
	let url: URL
	try {
		url = new URL(raw)
	} catch {
		return null
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return null
	if (!explicit) {
		if (url.hostname.endsWith(".convex.cloud"))
			url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site")
		else if (url.port === "3210") url.port = "3211"
		else return null
	}
	return url.origin
}

/**
 * The request as the Convex site should see it: same path and query, the caller's cookies and body,
 * and this origin named only in `x-better-auth-forwarded-*` (any `x-forwarded-*` the caller sent is
 * dropped, so it can't pose as another site). Better Auth checks that origin against its trusted list.
 * The `x-vercel-*` headers the platform adds to this function's request stay here: they describe the
 * caller and this deployment, and the Convex site needs none of them.
 */
export async function forwardAuth(request: Request, upstream: string): Promise<Response> {
	const incoming = new URL(request.url)
	if (!incoming.pathname.startsWith("/api/auth/"))
		return Response.json({ code: "NOT_FOUND" }, { status: 404 })
	const target = new URL(`${incoming.pathname}${incoming.search}`, upstream)
	const headers = new Headers(request.headers)
	for (const name of [...HOP_BY_HOP, "content-length", "host"]) headers.delete(name)
	for (const name of [...headers.keys()])
		if (name.startsWith("x-forwarded-") || name.startsWith("x-vercel-")) headers.delete(name)
	headers.delete("x-real-ip")
	headers.set("accept-encoding", "identity")
	headers.set("x-better-auth-forwarded-host", incoming.host)
	headers.set("x-better-auth-forwarded-proto", incoming.protocol.replace(/:$/, ""))
	const hasBody = request.method !== "GET" && request.method !== "HEAD"
	const body = hasBody ? await request.arrayBuffer() : undefined
	let answer: Response
	try {
		answer = await fetch(target, {
			method: request.method,
			headers,
			body: body && body.byteLength > 0 ? body : undefined,
			redirect: "manual",
		})
	} catch {
		return Response.json({ code: "UPSTREAM_UNREACHABLE" }, { status: 502 })
	}
	const out = new Headers(answer.headers)
	// fetch has already decoded the body, so its length and encoding no longer describe it.
	for (const name of [...HOP_BY_HOP, "content-encoding", "content-length"]) out.delete(name)
	out.set("cache-control", "no-store")
	return new Response(answer.body, {
		status: answer.status,
		statusText: answer.statusText,
		headers: out,
	})
}

async function handle(request: Request): Promise<Response> {
	const upstream = upstreamFrom(process.env)
	if (!upstream) return Response.json({ code: "AUTH_NOT_CONFIGURED" }, { status: 503 })
	return forwardAuth(request, upstream)
}

export const GET = handle
export const POST = handle
