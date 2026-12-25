// Edge parse for `billing:getStatus` (`v.any()` on the backend): the plan, this month's use against
// its allowances, the two balance buckets and what this viewer may do. A null limit means unlimited.
// Anything that is not a hosted plan with billing on parses to null, and no billing shows (native
// billing blindness): a self-hosted install never sees a plan, a price or a meter. Owner: S10.
import { z } from "zod/mini"

const count = z.catch(z.number(), 0)
const left = z.catch(z.nullable(z.number()), null)
/** Required: a limit the answer leaves out is not "unlimited", it hides billing. */
const limit = z.nullable(z.number())

const statusSchema = z.looseObject({
	plan: z.enum(["cloud_free", "cloud_plus"]),
	billingEnabled: z.literal(true),
	usage: z.looseObject({
		agentCalls: z.number(),
		voiceMinutes: z.number(),
		imports: z.number(),
		agentCallPeriod: z.string().check(z.regex(/^\d{4}-\d{2}$/)),
	}),
	limits: z.looseObject({
		agentCallsPerPeriod: limit,
		voiceMinutesPerPeriod: limit,
		importsPerPeriod: limit,
	}),
	credits: z.optional(
		z.looseObject({
			monthlyAllowanceRemaining: z.optional(
				z.looseObject({ agentMessages: left, voiceMinutes: left }),
			),
			packBalances: z.optional(z.looseObject({ agentMessages: count, voiceMinutes: count })),
			nearestPackExpiryDate: z.catch(z.nullable(z.string()), null),
		}),
	),
	billing: z.optional(
		z.looseObject({
			currentPeriodEnd: z.catch(z.nullable(z.number()), null),
			cancelAtPeriodEnd: z.catch(z.boolean(), false),
			billingOwnerUserId: z.catch(z.nullable(z.string()), null),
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
		const allowance = s.credits?.monthlyAllowanceRemaining
		return {
			plan: s.plan,
			period: s.usage.agentCallPeriod,
			used: { messages: s.usage.agentCalls, voice: s.usage.voiceMinutes, imports: s.usage.imports },
			limits: {
				messages: s.limits.agentCallsPerPeriod,
				voice: s.limits.voiceMinutesPerPeriod,
				imports: s.limits.importsPerPeriod,
			},
			allowanceLeft: {
				messages: allowance?.agentMessages ?? null,
				voice: allowance?.voiceMinutes ?? null,
			},
			packs: {
				messages: s.credits?.packBalances?.agentMessages ?? 0,
				voice: s.credits?.packBalances?.voiceMinutes ?? 0,
				expires: s.credits?.nearestPackExpiryDate ?? null,
			},
			renewsAt: s.billing?.currentPeriodEnd ?? null,
			ending: s.billing?.cancelAtPeriodEnd ?? false,
			ownerUserId: s.billing?.billingOwnerUserId ?? null,
			canCheckout: s.actions?.checkoutAvailable ?? false,
			canManage: s.actions?.portalAvailable ?? false,
		}
	}),
)

export type PlanStatus = NonNullable<z.output<typeof planStatusSchema>>
