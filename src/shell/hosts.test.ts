// The confirm host speaks an action's own copy when it carries one (S10's settings confirms), a
// generic question otherwise, and copy that cannot be built is a no: nothing is sent.
import { expect, test } from "vitest"
import { z } from "zod"
import { createRegistry, createRunner, defineAction } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { confirmCopyFor, createShellHosts } from "./hosts"

const leave = defineAction({
	name: "leave_household",
	title: "Leave household",
	description: "Use when testing.",
	phase: "ui",
	input: z.object({ householdId: z.string().describe("Which.") }).strict(),
	effect: "write",
	risk: "destructive-write",
	confirm: "dialog",
	idempotent: "none",
	load: async () => ({ default: { run: async () => ({ ok: true, summary: "Left" }) } }),
})

test("an action's own copy wins and reads names from screen context", () => {
	const screen = createScreenContext()
	screen.publish("settings", { phase: "ui", value: { household: { name: "Ana's Kitchen" } } })
	const def = Object.assign(
		{ ...leave },
		{
			confirmCopy: (_input: Record<string, unknown>, reader: typeof screen) => {
				const value = reader.read().data.settings as { household: { name: string } }
				return {
					title: `Leave ${value.household.name}?`,
					description: "You can join again with a new invite.",
					confirmLabel: "Leave",
					tone: "destructive" as const,
				}
			},
		},
	)
	const copy = confirmCopyFor({ def, input: { householdId: "h1" }, source: "pointer" }, screen)
	expect(copy.title).toBe("Leave Ana's Kitchen?")
	expect(copy.confirmLabel).toBe("Leave")
})

test("without its own copy, the question is the action's title", () => {
	const copy = confirmCopyFor(
		{ def: leave, input: { householdId: "h1" }, source: "pointer" },
		createScreenContext(),
	)
	expect(copy).toMatchObject({ title: "Leave household?", tone: "destructive" })
})

test("copy that throws is a no: the run is cancelled before anything is sent", async () => {
	const screen = createScreenContext()
	const broken = Object.assign(
		{ ...leave },
		{
			confirmCopy: () => {
				throw new Error("no names published")
			},
		},
	)
	const shell = createShellHosts(() => {}, screen)
	const runner = createRunner({
		registry: createRegistry([broken]),
		client: createFakeBackend().client,
		screen,
		confirm: shell.hosts.confirm,
	})
	expect(
		await runner.run("leave_household", { householdId: "h1" }, { source: "pointer" }),
	).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
})
