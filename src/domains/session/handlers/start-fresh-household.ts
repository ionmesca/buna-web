// start_fresh_household: the zero-household self-heal (`users:ensureMyHousehold`, idempotent). The
// gate's live membership read flips back to "present" on its own once it lands.
import type { z } from "zod"
import type { ActionHandler } from "@/actions"
import { api } from "@/backend"
import type { startFreshHouseholdInput } from "../inputs"

const handler: ActionHandler<z.output<typeof startFreshHouseholdInput>> = {
	async run(ctx) {
		await ctx.backend.mutation(api.users.ensureMyHousehold, {})
		return { ok: true, summary: "Your fresh household is ready" }
	},
}

export default handler
