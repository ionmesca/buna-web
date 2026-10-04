import type { ActionHandler } from "@/actions"

/** A navigation handler: moves the person to a same-origin path; writes nothing. */
export const navigateTo = (path: string): ActionHandler<Record<string, never>> => ({
	async run(ctx) {
		ctx.navigate(path)
		return { ok: true, summary: "Opened" }
	},
})
