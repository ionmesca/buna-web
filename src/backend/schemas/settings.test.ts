import { expect, test } from "vitest"
import { connectedTokensSchema } from "./settings"

const row = (label: string, more: Record<string, unknown> = {}) => ({
	_id: label,
	label,
	createdAt: 1,
	...more,
})

test("only the live connections are listed: the backend sends the ended ones as well", () => {
	const listed = connectedTokensSchema.parse([
		row("Claude", { provenHost: "claude.ai", expiresAt: Date.now() + 60_000 }),
		row("Disconnected", { revokedAt: 2 }),
		row("Ran out", { expiresAt: 3 }),
		row("A key"),
	])
	expect(listed.map(({ label, provenHost }) => [label, provenHost])).toEqual([
		["Claude", "claude.ai"],
		["A key", null],
	])
})
