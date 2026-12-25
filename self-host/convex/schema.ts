// One table holds the whole home: every row the app's rules read and write (recipes, the plan, the
// list, members, invites…), stored as JSON under its app id. The rules are the ones the web app's
// demo mode runs (src/backend/fake/handlers), so the two never drift apart: see self-host/README.md.
import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

export default defineSchema({
	rows: defineTable({
		/** The app's id for the row, such as `recipes_k3x9…`; its prefix names the table. */
		key: v.string(),
		table: v.string(),
		json: v.string(),
	})
		.index("by_key", ["key"])
		.index("by_table", ["table"]),
})
