// Fake Settings functions: connected-app tokens, billing status, the agent's preflight, data export,
// and account deletion. Shapes follow the backend (bearerAuth.ts, billing.ts, agent/preflight.ts,
// dataExport.ts, users.ts). The raw token exists only in the create answer, as on the backend.
// `users:getCurrentUser` is S1's fake (docs/owners.md). Owner: S10.
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { callerId, defaultMembership } from "./household"

/** A self-hosted install with metering off: the backend answers plan `self_host`, billing off. */
const SELF_HOST_BILLING = {
	plan: "self_host",
	provider: null,
	billingEnabled: false,
	billingConfigured: false,
	agentAccess: true,
}

const DEFAULT_PREFLIGHT = {
	contractVersion: "v1",
	text: { enabled: true, provider: "openrouter", model: "fake-model" },
	streaming: { enabled: true },
	webSearch: { configured: false },
	voice: { enabled: true, openaiConfigured: true, model: "fake-voice" },
}

type BilledRow = FakeDoc & { billing: { withdrawable: { id: string }[] }; limits: object }

const singleton = (ctx: FakeContext, table: string) => {
	const row: Partial<FakeDoc> = ctx.db.all(table)[0] ?? {}
	const { _id, _creationTime, ...fields } = row
	return fields
}

function tokenRow(ctx: FakeContext, row: FakeDoc) {
	return {
		_id: row._id,
		createdAt: row.createdAt,
		expiresAt: row.expiresAt,
		householdId: row.householdId,
		householdName: ctx.db.get(String(row.householdId))?.name ?? row.householdId,
		label: row.label,
		lastUsedAt: row.lastUsedAt,
		tokenClass: row.tokenClass,
		tokenPrefix: row.tokenPrefix,
		revokedAt: row.revokedAt,
		provenHost: row.provenHost,
		onThisComputer: row.onThisComputer,
	}
}

export const settingsHandlers: FakeHandlers = {
	// Every one of the caller's, live or not, as the backend answers.
	"bearerAuth:listMyConnectionTokens": (ctx: FakeContext) =>
		ctx.db
			.all("bearerTokens")
			.filter((row) => row.userId === callerId(ctx.db))
			.sort((a, b) => (b.createdAt as number) - (a.createdAt as number))
			.map((row) => tokenRow(ctx, row)),
	"bearerAuth:createBearerToken": (
		ctx: FakeContext,
		args: { householdId: string; label: string; tokenClass: string },
	) => {
		const label = args.label.trim()
		if (!label) throw fakeDomainError("invalid_label", "Give the token a name.")
		const tokenId = ctx.db.insert("bearerTokens", {
			userId: callerId(ctx.db),
			householdId: args.householdId,
			label,
			tokenClass: args.tokenClass,
			createdAt: ctx.now(),
		})
		const token = `buna_fake_${tokenId}_c0ffee5ecret`
		const tokenPrefix = token.slice(0, 12)
		ctx.db.patch(tokenId, { tokenPrefix })
		return {
			token,
			tokenId,
			tokenPrefix,
			label,
			tokenClass: args.tokenClass,
			householdId: args.householdId,
			householdName: ctx.db.get(args.householdId)?.name ?? args.householdId,
			createdAt: ctx.now(),
			expiresAt: ctx.now() + 365 * 24 * 3_600_000,
		}
	},
	"bearerAuth:revokeBearerToken": (ctx: FakeContext, args: { tokenId: string }) => {
		const row = ctx.db.get(args.tokenId)
		if (!row || row.userId !== callerId(ctx.db))
			throw fakeDomainError("not_found", "Token not found")
		const revokedAt = (row.revokedAt as number | undefined) ?? ctx.now()
		ctx.db.patch(row._id, { revokedAt })
		return { revoked: true, revokedAt, tokenId: row._id }
	},
	"billing:getStatus": (ctx: FakeContext) => ({
		householdId: defaultMembership(ctx.db)?.householdId ?? null,
		...SELF_HOST_BILLING,
		...singleton(ctx, "billingStatus"),
	}),
	// Written down at once, as on the backend; what was bought goes a moment later there, here with it.
	"billing/withdrawals:withdraw": (
		ctx: FakeContext,
		args: { kind: string; purchaseId: string },
	) => {
		const row = ctx.db.all("billingStatus")[0] as BilledRow | undefined
		const open = row?.billing.withdrawable ?? []
		if (!row || !open.some(({ id }) => id === args.purchaseId))
			throw fakeDomainError(
				"withdrawal_closed",
				"This purchase can't be withdrawn from here. Write to support@heybuna.com.",
			)
		ctx.db.patch(row._id, {
			...(args.kind === "plus"
				? {
						plan: "cloud_free",
						limits: {
							...row.limits,
							activeRecipes: 100,
							agentCallsPerPeriod: 10,
							importsPerPeriod: 10,
						},
					}
				: {}),
			billing: { ...row.billing, withdrawable: open.filter(({ id }) => id !== args.purchaseId) },
		})
		return { requestedAt: ctx.now(), email: ctx.db.get(String(callerId(ctx.db)))?.email ?? null }
	},
	"agent/preflight:getAgentPreflight": (ctx: FakeContext) => ({
		...DEFAULT_PREFLIGHT,
		...singleton(ctx, "agentPreflight"),
	}),
	"dataExport:exportHouseholdData": (ctx: FakeContext, args: { householdId?: string }) => {
		const household = ctx.db.get(String(args.householdId ?? defaultMembership(ctx.db)?.householdId))
		if (!household) throw fakeDomainError("forbidden", "No household for this account.")
		const body = JSON.stringify({ household: { name: household.name }, exportedAt: ctx.now() })
		return {
			generatedAt: ctx.now(),
			storageId: "kg_fake_export",
			url: `data:application/json;charset=utf-8,${encodeURIComponent(body)}`,
		}
	},
	"users:deleteAccount": (ctx: FakeContext) => {
		const me = callerId(ctx.db)
		if (!me) throw fakeDomainError("unauthenticated", "Sign in first.")
		for (const row of ctx.db.all("householdMembers")) if (row.userId === me) ctx.db.delete(row._id)
		for (const row of ctx.db.all("fakeSession")) ctx.db.delete(row._id)
		ctx.db.delete(me)
		return { status: "completed", jobId: null, householdPurgeJobIds: [] }
	},
}
