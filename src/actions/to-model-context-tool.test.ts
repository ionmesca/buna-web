// The WebMCP bridge's mapping on its own (plan 1.8; src/app/webmcp.ts wires it): an action becomes a
// `document.modelContext` tool with the same name, schema and a result that is plain JSON within
// Chrome's 1,500-character guidance. Nothing here registers a tool.
import { expect, test } from "vitest"
import { z } from "zod"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import { type ActionDef, defineAction, type Risk } from "./define"
import { createRegistry } from "./registry"
import { createRunner } from "./runner"
import { TOOL_RESULT_LIMIT, toModelContextTool, toModelContextTools } from "./to-model-context-tool"
import { undoRun } from "./undo-run"

const input = z.object({ note: z.string().describe("A short note.") }).strict()

function sample(name: string, risk: Risk, extra: Partial<ActionDef<typeof input>> = {}) {
	return defineAction({
		name,
		title: "Sample",
		description: "Use when testing.",
		phase: "review",
		input,
		effect: risk === "read" ? "read" : "write",
		risk,
		confirm: risk === "benign-write" || risk === "read" ? "none" : "undo",
		idempotent: "none",
		load: async () => ({
			default: {
				run: async (_ctx, value) => ({
					ok: true as const,
					summary: `Noted ${value.note.slice(0, 20)}`,
					data: { echo: value.note },
				}),
			},
		}),
		...extra,
	})
}

const defs = [
	sample("read_note", "read"),
	sample("save_note", "benign-write"),
	sample("plan_note", "consequential-write"),
	sample("drop_note", "destructive-write"),
	sample("import_note", "benign-write", { untrusted: true }),
	sample("revoke_note", "destructive-write", { agent: false }),
]

function setup() {
	const fake = createFakeBackend()
	const registry = createRegistry([...defs, undoRun])
	const runner = createRunner({ registry, client: fake.client, screen: createScreenContext() })
	return { registry, runner }
}

test("risk maps to the WebMCP annotations; imported content is flagged untrusted", () => {
	const { registry, runner } = setup()
	const hints = Object.fromEntries(
		toModelContextTools(registry, runner).map((tool) => [tool.name, tool.annotations]),
	)
	expect(hints).toEqual({
		read_note: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: false },
		save_note: { readOnlyHint: false, consequentialHint: false, untrustedContentHint: false },
		plan_note: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: false },
		drop_note: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: false },
		import_note: { readOnlyHint: false, consequentialHint: false, untrustedContentHint: true },
		undo_run: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: false },
	})
})

test("actions kept from agents are never offered as tools", () => {
	const { registry, runner } = setup()
	const revoke = registry.get("revoke_note")
	if (!revoke) throw new Error("missing sample")
	expect(toModelContextTool(revoke, runner)).toBeNull()
	expect(toModelContextTools(registry, runner).map((tool) => tool.name)).not.toContain(
		"revoke_note",
	)
})

test("a tool carries the action's name, title, description and a JSON Schema object input", () => {
	const { registry, runner } = setup()
	const undo = toModelContextTools(registry, runner).find((tool) => tool.name === "undo_run")
	expect(undo).toMatchObject({ name: "undo_run", title: "Undo a change" })
	expect(undo?.description).toMatch(/^Use when /)
	expect(JSON.parse(JSON.stringify(undo?.inputSchema))).toEqual({
		type: "object",
		properties: {
			runId: {
				type: "string",
				minLength: 1,
				description: "The run id a change returned (its receipt's undo handle).",
			},
			reason: {
				type: "string",
				maxLength: 200,
				description: "Why, in a few words. Required when an agent undoes.",
			},
		},
		required: ["runId"],
		additionalProperties: false,
	})
})

test("execute resolves invalid input to invalid_input instead of throwing", async () => {
	const { registry, runner } = setup()
	const save = registry.get("save_note")
	if (!save) throw new Error("missing sample")
	const tool = toModelContextTool(save, runner)
	await expect(tool?.execute({ note: 3, extra: true })).resolves.toMatchObject({
		ok: false,
		code: "invalid_input",
		outcome: "not_sent",
	})
})

test("execute runs as a webmcp source, honours the agent's abort signal, and stays within 1,500 characters", async () => {
	const { registry, runner } = setup()
	const save = registry.get("save_note")
	if (!save) throw new Error("missing sample")
	const tool = toModelContextTool(save, runner)
	const short = await tool?.execute({ note: "oat milk" })
	expect(short).toMatchObject({ ok: true, summary: "Noted oat milk", data: { echo: "oat milk" } })

	const controller = new AbortController()
	controller.abort()
	await expect(
		tool?.execute({ note: "late" }, { signal: controller.signal }),
	).resolves.toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })

	const long = await tool?.execute({ note: "x".repeat(4000) })
	const text = JSON.stringify(long)
	expect(text.length).toBeLessThanOrEqual(TOOL_RESULT_LIMIT)
	expect(long).toMatchObject({ ok: true, truncated: true })
	expect(long).not.toHaveProperty("data")
})

test("long failures and long summaries are clipped, keeping code, outcome and operation id", async () => {
	const { registry, runner } = setup()
	const save = registry.get("save_note")
	if (!save) throw new Error("missing sample")
	const tool = toModelContextTool(save, runner)
	const invalid = await tool?.execute(
		Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`field_${i}_${"x".repeat(40)}`, i])),
	)
	expect(JSON.stringify(invalid).length).toBeLessThanOrEqual(TOOL_RESULT_LIMIT)
	expect(invalid).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
	expect(invalid?.operationId).toBeTruthy()
})

test("text that grows when serialized (quotes, backslashes) still fits the cap", async () => {
	const echo = (name: string, ok: boolean) =>
		sample(name, "benign-write", {
			load: async () => ({
				default: {
					run: async (_ctx, value) =>
						ok
							? { ok: true as const, summary: value.note, data: { echo: value.note } }
							: { ok: false as const, code: "refused", message: value.note },
				},
			}),
		})
	const registry = createRegistry([echo("say_note", true), echo("refuse_note", false)])
	const runner = createRunner({
		registry,
		client: createFakeBackend().client,
		screen: createScreenContext(),
	})
	for (const name of ["say_note", "refuse_note"]) {
		const def = registry.get(name)
		if (!def) throw new Error(`missing ${name}`)
		for (const note of ['"'.repeat(1400), "\\".repeat(1400), "\u0001".repeat(600)]) {
			const result = await toModelContextTool(def, runner)?.execute({ note })
			expect(JSON.stringify(result).length, name).toBeLessThanOrEqual(TOOL_RESULT_LIMIT)
			expect(result?.operationId).toBeTruthy()
			const text = result?.ok ? result.summary : result?.message
			expect(text?.endsWith("…")).toBe(true)
		}
	}
})
