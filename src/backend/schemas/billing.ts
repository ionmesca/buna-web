// Edge parse for `billing:getStatus` (`v.any()` on the backend): the plan, this month's use against
// its allowances, the recipes saved against what the plan holds, the two balance buckets and what this viewer may do. A null limit means unlimited.
// Voice minutes are in the answer too and are not read: the web has no voice to spend them on.
// Anything that is not a hosted plan with billing on parses to null, and no billing shows (native
// billing blindness): a self-hosted install never sees a plan, a price or a meter. Owner: S10.
import { z } from "zod/mini"

const count = z.catch(z.number(), 0)
/** Required: a limit the answer leaves out is not "unlimited", it hides billing. */
const limit = z.nullable(z.number())

/** What this viewer bought and may still withdraw from. One this can't read is not offered. */
const withdrawable = z.looseObject({
	kind: z.enum(["plus", "pack"]),
	id: z.string(),
	purchasedAt: z.number(),
})

const statusSchema = z.looseObject({
	householdId: z.catch(z.nullable(z.string()), null),
	plan: z.enum(["cloud_free", "cloud_plus"]),
	billingEnabled: z.literal(true),
	usage: z.looseObject({
		activeRecipes: z.number(),
		agentCalls: z.number(),
		imports: z.number(),
		agentCallPeriod: z.string().check(z.regex(/^\d{4}-\d{2}$/)),
	}),
	limits: z.looseObject({
		activeRecipes: limit,
		agentCallsPerPeriod: limit,
		importsPerPeriod: limit,
	}),
	credits: z.optional(
		z.looseObject({
			packBalances: z.optional(z.looseObject({ agentMessages: count })),
			nearestPackExpiryDate: z.catch(z.nullable(z.string()), null),
		}),
	),
	billing: z.optional(
		z.looseObject({
			currentPeriodEnd: z.catch(z.nullable(z.number()), null),
			cancelAtPeriodEnd: z.catch(z.boolean(), false),
			billingOwnerUserId: z.catch(z.nullable(z.string()), null),
			withdrawable: z.catch(z.array(z.catch(z.nullable(withdrawable), null)), []),
		}),
	),
	actions: z.optional(
		z.looseObject({
			checkoutAvailable: z.catch(z.boolean(), false),
			portalAvailable: z.catch(z.boolean(), false),
		}),
	),
})

export const planStatusSchema = z.pipe(
	z.unknown(),
	z.transform((raw) => {
		const parsed = statusSchema.safeParse(raw)
		if (!parsed.success) return null
		const s = parsed.data
		return {
			householdId: s.householdId,
			plan: s.plan,
			period: s.usage.agentCallPeriod,
			used: {
				messages: s.usage.agentCalls,
				imports: s.usage.imports,
				recipes: s.usage.activeRecipes,
			},
			limits: {
				messages: s.limits.agentCallsPerPeriod,
				imports: s.limits.importsPerPeriod,
				recipes: s.limits.activeRecipes,
			},
			packs: {
				messages: s.credits?.packBalances?.agentMessages ?? 0,
				expires: s.credits?.nearestPackExpiryDate ?? null,
			},
			renewsAt: s.billing?.currentPeriodEnd ?? null,
			ending: s.billing?.cancelAtPeriodEnd ?? false,
			ownerUserId: s.billing?.billingOwnerUserId ?? null,
			withdrawable: (s.billing?.withdrawable ?? []).flatMap((one) =>
				one ? [{ kind: one.kind, id: one.id, purchasedAt: one.purchasedAt }] : [],
			),
			canCheckout: s.actions?.checkoutAvailable ?? false,
			canManage: s.actions?.portalAvailable ?? false,
		}
	}),
)

export type PlanStatus = NonNullable<z.output<typeof planStatusSchema>>
