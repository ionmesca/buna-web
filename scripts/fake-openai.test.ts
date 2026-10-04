import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, test } from "vitest"

let server: ChildProcess
let origin: string
const logs = mkdtempSync(join(tmpdir(), "buna-fake-model-"))

beforeAll(async () => {
	server = spawn("bun", ["scripts/fake-openai.ts", "--port", "0"], {
		env: { ...process.env, FAKE_OPENAI_LOG: join(logs, "requests.jsonl") },
		stdio: ["ignore", "pipe", "pipe"],
	})
	origin = await new Promise<string>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("Fake model did not start")), 3000)
		server.once("error", reject)
		server.once("exit", () => reject(new Error("Fake model exited before listening")))
		server.stdout?.on("data", (chunk) => {
			const url = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
			if (url) {
				clearTimeout(timer)
				resolve(url)
			}
		})
	})
})

afterAll(() => {
	server?.kill()
	rmSync(logs, { recursive: true, force: true })
})

const RECIPE = "Journey receipt lunch a1b2c3"
const MESSAGE = `Plan lunch on 2026-11-03. Recipe: ${RECIPE}`

async function reply(message: string, outputs: Array<{ name: string; output: string }> = []) {
	const response = await fetch(`${origin}/v1/responses`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			input: [
				{ role: "user", content: message },
				...outputs.map((item, i) => ({
					type: "function_call_output",
					call_id: `call_${item.name}_${i}`,
					output: item.output,
				})),
			],
		}),
	})
	const body = (await response.json()) as { output: Array<{ name?: string; arguments?: string }> }
	return { name: body.output[0]?.name, args: JSON.parse(body.output[0]?.arguments ?? "{}") }
}

const search = {
	name: "searchRecipes",
	output: JSON.stringify({ recipes: [{ recipeId: "journey-recipe", title: RECIPE }] }),
}

test("the journey searches for its own recipe", async () => {
	expect(await reply(MESSAGE)).toEqual({ name: "searchRecipes", args: { query: RECIPE, limit: 5 } })
})

test.each([
	{ name: "planning", attempts: [] },
	{
		name: "review retry",
		attempts: [{ name: "planMeal", output: '{"error":"recipe_review_required"}' }],
	},
])("$name stays on the journey's dated lunch", async ({ attempts }) => {
	expect(await reply(MESSAGE, [search, ...attempts])).toMatchObject({
		name: "planMeal",
		args: { date: "2026-11-03", mealType: "lunch", recipeId: "journey-recipe", title: RECIPE },
	})
})

test("ordinary dinner asks keep their existing target", async () => {
	expect(await reply("Plan dinner for tomorrow", [search])).toMatchObject({
		name: "planMeal",
		args: { mealType: "dinner" },
	})
})
