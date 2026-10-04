import type { ActionHandler } from "@/actions"
import { type SettingsSection, settingsSectionTitle } from "../actions/sections"

/** Moves to one Settings section (its own page on the phone, the right column on desktop). */
const handler: ActionHandler<{ section: SettingsSection }> = {
	async run(ctx, input) {
		ctx.navigate(`/settings/${input.section}`)
		return { ok: true, summary: settingsSectionTitle(input.section) }
	},
}

export default handler
