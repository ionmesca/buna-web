// What an app that asks to connect wants, and the code a command line tool shows. Typed on the
// backend already; parsed here so the approval pages never promise anything from a shape they
// did not expect. Owner: S1.
import { z } from "zod/mini"

/** `oauthServer:previewAuthorizationRequest`: who is asking, for what, or why it can't be asked. */
export const appPreviewSchema = z.union([
	z.looseObject({
		ok: z.literal(true),
		client: z.looseObject({
			/** The name the app gave itself. It proves nothing (connecting-app.ts). */
			name: z.string(),
			clientOrigin: z.string(),
			/** Where the answer goes: the one thing about the app that is checked. */
			redirectHost: z.string(),
			source: z.string(),
		}),
		requestedScopes: z.array(z.string()),
		defaultScopes: z.array(z.string()),
		warnings: z.array(z.string()),
	}),
	z.looseObject({ ok: z.literal(false), error: z.string(), errorDescription: z.string() }),
])

export type AppPreview = Extract<z.output<typeof appPreviewSchema>, { ok: true }>

/** `deviceAuth:lookupDeviceRequest`: null for a code that isn't there or has run out. */
export const deviceRequestSchema = z.nullable(
	z.looseObject({ clientId: z.string(), status: z.string() }),
)
