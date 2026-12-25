// Plan ahead without Buna's assistant copies a prompt for the person's own agent, naming the tools
// the self-host guide documents, and says when the clipboard refuses.
import { readFileSync } from "node:fs"
import { afterEach, expect, test, vi } from "vitest"
import { copyPlanAheadPrompt, PLAN_AHEAD_PROMPT } from "./plan-ahead"

afterEach(() => vi.unstubAllGlobals())

test("copies the prompt, and the prompt names only tools the self-host guide documents", async () => {
	const copied: string[] = []
	vi.stubGlobal("navigator", {
		clipboard: { writeText: async (text: string) => void copied.push(text) },
	})
	expect(await copyPlanAheadPrompt()).toEqual({
		ok: true,
		summary: "Copied a prompt for your own agent",
	})
	expect(copied).toEqual([PLAN_AHEAD_PROMPT])
	const guide = readFileSync("self-host/AGENTS-RECIPES.md", "utf8")
	for (const tool of PLAN_AHEAD_PROMPT.match(/tools:\w+/g) ?? [])
		expect(guide).toContain(`\`${tool}\``)
})

test("a refused clipboard with no fallback is a failure, not a false Copied", async () => {
	vi.stubGlobal("navigator", {
		clipboard: { writeText: async () => Promise.reject(new Error("no")) },
	})
	vi.stubGlobal("document", {
		createElement: () => ({ setAttribute() {}, style: {}, select() {}, remove() {} }),
		body: { append() {} },
		execCommand: () => false,
	})
	expect(await copyPlanAheadPrompt()).toMatchObject({ ok: false, code: "clipboard" })
})
