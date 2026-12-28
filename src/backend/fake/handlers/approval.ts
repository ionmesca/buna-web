// Fake approval functions (docs/owners.md: `oauthServer:*`, `deviceAuth:*`,
// `users:ensureHouseholdForAuthorization`), hosted Buna only: a self-hosted one connects agents with
// a key. The app that asks is read off its own request, as the backend reads one it has not met
// before; a tool's code is a `deviceAuthCodes` row. An answer given is kept in `approvals`, so a
// test can see what was granted.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, membershipIn } from "./household"

type Request = {
	clientId: string
	redirectUri: string
	responseType: string
	resource: string
	scope?: string
	state?: string
}
type Allow = Request & {
	householdId: string
	tokenClass: "full" | "readonly"
	selectedScopes?: string[]
}

const hostOf = (address: string) => {
	try {
		return new URL(address)
	} catch {
		return null
	}
}

function requireCaller(ctx: FakeContext) {
	const me = callerId(ctx.db)
	if (!me) throw fakeDomainError("unauthorized", "Authentication required")
	return me
}

function preview(ctx: FakeContext, args: Request) {
	requireCaller(ctx)
	const redirect = hostOf(args.redirectUri)
	const local = redirect?.hostname === "localhost" || redirect?.hostname === "127.0.0.1"
	if (!redirect || (redirect.protocol !== "https:" && !local))
		return { ok: false, error: "invalid_request", errorDescription: "Invalid redirect_uri." }
	const document = args.clientId.startsWith("https://") ? hostOf(args.clientId) : null
	return {
		ok: true,
		client: {
			clientId: args.clientId,
			name: document?.hostname ?? args.clientId,
			displayName: document?.hostname ?? args.clientId,
			clientOrigin: (document ?? redirect).origin,
			redirectHost: redirect.host,
			source: document ? "cimd" : "dynamic",
		},
		requestedScopes: (args.scope ?? "").split(/\s+/).filter(Boolean),
		defaultScopes: ["calendar:read", "recipes:read"],
		warnings: ["unknown_client", ...(local ? ["localhost_redirect"] : [])],
	}
}

function answer(args: Request, params: Record<string, string>) {
	const back = new URL(args.redirectUri)
	for (const [key, value] of Object.entries(params)) back.searchParams.set(key, value)
	if (args.state) back.searchParams.set("state", args.state)
	return { redirectUrl: back.toString() }
}

const pendingCode = (ctx: FakeContext, userCode: string): FakeDoc | undefined =>
	ctx.db
		.all("deviceAuthCodes")
		.find((row) => row.userCode === userCode && Number(row.expiresAt) > ctx.now())

function requireCode(ctx: FakeContext, userCode: string) {
	const code = pendingCode(ctx, userCode)
	if (!code) throw new Error("Device code not found")
	if (code.status !== "pending") throw new Error("Device code already used")
	return code
}

export const approvalHandlers: FakeHandlers = {
	"users:ensureHouseholdForAuthorization": (ctx: FakeContext, args: { region?: string }) => {
		const userId = requireCaller(ctx)
		if (ctx.db.all("householdMembers").some((row) => row.userId === userId))
			return { status: "ready" }
		const name = String(ctx.db.get(userId)?.name ?? "My")
		const householdId = ctx.db.insert("households", {
			name: `${name}'s household`,
			isPersonal: true,
			...(args.region ? { region: args.region } : {}),
		})
		ctx.db.insert("householdMembers", { householdId, userId, role: "owner", isDefault: true })
		return { status: "created" }
	},
	"oauthServer:previewAuthorizationRequest": preview,
	"oauthServer:createAuthorizationCode": (ctx: FakeContext, args: Allow) => {
		if (!membershipIn(ctx.db, args.householdId, requireCaller(ctx)))
			throw fakeDomainError("forbidden", "Not a member of the requested household")
		ctx.db.insert("approvals", { ...args })
		return { ...answer(args, { code: "demo-code" }), expiresAt: ctx.now() + 60_000 }
	},
	"oauthServer:denyAuthorizationRequest": (ctx: FakeContext, args: Request) => {
		requireCaller(ctx)
		return answer(args, { error: "access_denied" })
	},
	"deviceAuth:lookupDeviceRequest": (ctx: FakeContext, args: { userCode: string }) => {
		const code = callerId(ctx.db) ? pendingCode(ctx, args.userCode) : undefined
		if (!code) return null
		const { clientId, status, expiresAt } = code
		return { clientId, status, expiresAt, tokenLabel: "Buna CLI" }
	},
	"deviceAuth:approveDevice": (
		ctx: FakeContext,
		args: { userCode: string; householdId: string; tokenLabel: string; tokenClass: string },
	) => {
		requireCaller(ctx)
		const code = requireCode(ctx, args.userCode)
		ctx.db.patch(code._id, { ...args, status: "approved" })
		return { ...args, status: "approved", householdName: ctx.db.get(args.householdId)?.name }
	},
	"deviceAuth:denyDevice": (ctx: FakeContext, args: { userCode: string }) => {
		requireCaller(ctx)
		ctx.db.patch(requireCode(ctx, args.userCode)._id, { status: "denied" })
		return { userCode: args.userCode, status: "denied" }
	},
}
