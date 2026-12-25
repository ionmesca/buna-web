// The HTTP routes: Better Auth's sign-in, session and token endpoints, open to the web app's origin,
// and the web app itself on every other path, once setup has uploaded it.
import { registerStaticRoutes } from "@convex-dev/static-hosting"
import { type HttpRouter, httpRouter, type RouteSpec } from "convex/server"
import { components } from "./_generated/api"
import { httpAction } from "./_generated/server"
import { authComponent, createAuth } from "./auth"

/** As vercel.json sends for the hosted app: nobody may put this Buna in a frame. */
const HEADERS = {
	"X-Frame-Options": "DENY",
	"Content-Security-Policy": "frame-ancestors 'none'",
	"Referrer-Policy": "strict-origin-when-cross-origin",
}

const http = httpRouter()
authComponent.registerRoutes(http, createAuth, { cors: true })

const withHeaders = (spec: RouteSpec): RouteSpec => {
	// What httpAction was given, which Convex keeps on the function it returns.
	const { _handler: serve } = spec.handler as unknown as {
		_handler: Parameters<typeof httpAction>[0]
	}
	return {
		...spec,
		handler: httpAction(async (ctx, request) => {
			const served = await serve(ctx, request)
			const response = new Response(served.body, served)
			for (const [name, value] of Object.entries(HEADERS)) response.headers.set(name, value)
			return response
		}),
	}
}
registerStaticRoutes(
	{ route: (spec: RouteSpec) => http.route(withHeaders(spec)) } as HttpRouter,
	components.staticHosting,
)

export default http
