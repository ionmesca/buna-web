import type { ActionHandler } from "@/actions"
import { type SettingsSection, settingsSectionTitle } from "../actions/sections"

/** Moves to one Settings section (its own page on the phone, the right column on desktop); Plan
 *  can open on the allowance that ran out. */
const handler: ActionHandler<{ section: SettingsSection; limit?: string }> = {
	async run(ctx, input) {
		const limit = input.section === "plan" && input.limit ? `?limit=${input.limit}` : ""
		ctx.navigate(`/settings/${input.section}${limit}`)
		return { ok: true, summary: settingsSectionTitle(input.section) }
	},
}

export default handler
