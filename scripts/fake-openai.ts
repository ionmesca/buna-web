#!/usr/bin/env bun
/**
 * Fake OpenAI server for the LOCAL Convex backend (web v1 e2e lane). Free, offline, deterministic.
 *
 * Serves the OpenAI Responses API the backend's agent calls (`@ai-sdk/openai` default
 * instance reads OPENAI_BASE_URL), both streaming (SSE) and non-streaming, plus a minimal
 * /v1/chat/completions. It binds 127.0.0.1 only and never forwards anything anywhere.
 *
 * Script (keyed on the latest user message, lower-cased):
 *   - mentions "shopping" or "list"  -> step 1: addShoppingItems(lemons x2); step 2: text receipt
 *   - mentions "plan" or "dinner"    -> step 1: searchRecipes; step 2: planMeal(first hit, tomorrow
 *                                       dinner); explicit dated lunches name their own recipe.
 *                                       Step 3: text. No recipe found -> text says so.
 *   - anything else                   -> one canned text reply
 * Structured-output requests (text.format json_schema) get "{}" and are logged.
 *
 * /v1/chat/completions is the OpenRouter-compatible door the IMPORT pipeline uses when the
 * local backend sets OPENROUTER_BASE_URL (backend change 6, loopback-only): the extract,
 * grounding and intelligence prompts get fixed JSON (FAKE_RECIPE) with usage.cost = 0.
 *
 * Every request is appended to $FAKE_OPENAI_LOG (default ./fake-openai.log.jsonl) as
 * { at, path, model, stream, lastUser, step, tools } so tests can assert what was asked.
 *
 * Usage: bun scripts/fake-openai.ts [--port 4010]
 */

const port = Number(
	process.argv.includes("--port") ? process.argv[process.argv.indexOf("--port") + 1] : 4010,
)
const logPath = process.env.FAKE_OPENAI_LOG ?? "./fake-openai.log.jsonl"
export const CANNED_TEXT = "This is the fake model on your local backend. Nothing was spent."

type Item = Record<string, unknown>
type Plan =
	| { kind: "text"; text: string }
	| { kind: "call"; name: string; args: Record<string, unknown> }

function textOf(content: unknown): string {
	if (typeof content === "string") return content
	if (Array.isArray(content))
		return content
			.map((p) =>
				p && typeof p === "object" && typeof (p as Item).text === "string"
					? String((p as Item).text)
					: "",
			)
			.join(" ")
	return ""
}

/** Items after the last user message: the tool outputs this turn has produced so far. */
function turnState(input: unknown): {
	lastUser: string
	outputs: Array<{ name: string; output: string }>
} {
	const items: Item[] = Array.isArray(input)
		? (input as Item[])
		: typeof input === "string"
			? [{ role: "user", content: input }]
			: []
	let lastUserIdx = -1
	for (let i = items.length - 1; i >= 0; i--) {
		if (items[i].role === "user") {
			lastUserIdx = i
			break
		}
	}
	const lastUser = lastUserIdx >= 0 ? textOf(items[lastUserIdx].content) : ""
	const outputs = items
		.slice(lastUserIdx + 1)
		.filter((it) => it.type === "function_call_output")
		.map((it) => {
			// call ids are minted here as call_<toolName>_<n>, so the name survives item_reference replay.
			const name = String(it.call_id ?? "")
				.split("_")
				.slice(1, -1)
				.join("_")
			const output = typeof it.output === "string" ? it.output : JSON.stringify(it.output)
			return { name, output }
		})
	return { lastUser, outputs }
}

function tomorrow(): string {
	const d = new Date(Date.now() + 24 * 3600 * 1000)
	return d.toISOString().slice(0, 10)
}

function firstRecipe(output: string): { id: string; title: string } | null {
	const id = output.match(/"(?:recipeId|id|_id)"\s*:\s*"([^"]+)"/)
	const title = output.match(/"title"\s*:\s*"([^"]+)"/)
	return id ? { id: id[1], title: title?.[1] ?? "that recipe" } : null
}

export function decide(
	lastUserRaw: string,
	outputs: Array<{ name: string; output: string }>,
): Plan {
	const lastUser = lastUserRaw.toLowerCase()
	if (/shopping|\blist\b/.test(lastUser)) {
		if (outputs.length === 0)
			return {
				kind: "call",
				name: "addShoppingItems",
				args: { items: [{ name: "lemons", quantity: 2 }] },
			}
		return { kind: "text", text: "Added 2 lemons to your shopping list." }
	}
	if (/\bplan\b|dinner/.test(lastUser)) {
		const lunchDate = lastUser.match(/\bplan lunch on (\d{4}-\d{2}-\d{2})\b/)?.[1]
		const date = lunchDate ?? tomorrow()
		const mealType = lunchDate ? "lunch" : "dinner"
		const query = lunchDate ? lastUserRaw.match(/\bRecipe:\s*([^\n]+)/i)?.[1]?.trim() : undefined
		const search = outputs.find((o) => o.name === "searchRecipes")
		const planAttempts = outputs.filter((o) => o.name === "planMeal")
		const planned = planAttempts.at(-1)
		if (!search)
			return { kind: "call", name: "searchRecipes", args: { query: query ?? "dinner", limit: 5 } }
		// The safety gate answers the first planMeal with recipe_review_required + ingredients; retry once.
		const needsRetry =
			planAttempts.length === 1 && /recipe_review_required/.test(planned?.output ?? "")
		if (!planned || needsRetry) {
			const hit = firstRecipe(search.output)
			if (!hit)
				return { kind: "text", text: "You have no recipes yet, so there is nothing to plan." }
			return {
				kind: "call",
				name: "planMeal",
				args: {
					date,
					mealType,
					recipeId: hit.id,
					title: hit.title,
					reason: "Picked by the fake model",
					intent: "confirm",
				},
			}
		}
		if (/"applied"\s*:\s*false|"error"\s*:/.test(planned.output))
			return { kind: "text", text: "I could not plan that meal." }
		return { kind: "text", text: `Planned ${mealType} for ${date}.` }
	}
	return { kind: "text", text: CANNED_TEXT }
}

/** The recipe every fake import extracts (title overridable, see namedRecipe). Tests assert on it. */
export const FAKE_RECIPE = {
	title: "Fake lemon rice",
	description: "A fixed recipe from the fake import model.",
	language: "en",
	servings: 4,
	times: { prep: 5, cook: 20, total: 25 },
	ingredients: ["300 g basmati rice", "1 lemon", "2 tbsp butter", "1 tsp salt"],
	steps: [
		"Rinse the rice.",
		"Simmer the rice in salted water for 15 minutes.",
		"Stir in butter and lemon zest.",
	],
	cuisine: "indian",
	tags: ["side", "quick"],
	evidenceCompleteness: "complete",
}

type ImportKind = "extract" | "grounding" | "intelligence"

function importPromptKind(prompt: string): ImportKind | null {
	if (/^Extract (recipe details|a recipe)/.test(prompt)) return "extract"
	if (prompt.startsWith("Check whether each extracted recipe field")) return "grounding"
	if (prompt.startsWith("Review this extracted recipe")) return "intelligence"
	return null
}

/**
 * A source text can name its recipe and list its own ingredients, so a test can import several
 * distinct recipes whose groceries are told apart on the shopping list:
 *   "Recipe name: X."                 -> titled X (and a slug of its own)
 *   "Ingredients: 1 lemon; 2 leeks."  -> those ingredients (";" between them; capital I, so the
 *                                        prompt's own "- ingredients:" guideline never matches)
 * Without a marker, that part of FAKE_RECIPE stays as is.
 */
export function namedRecipe(prompt: string): typeof FAKE_RECIPE {
	const name = prompt.match(/Recipe name:\s*([^\n.]{2,80})/i)?.[1]?.trim()
	const ingredients = prompt
		.match(/(?:^|\s)Ingredients:\s*([^\n]+?)\.(?=\s|$)/)?.[1]
		?.split(";")
		.map((item) => item.trim())
		.filter(Boolean)
	return {
		...FAKE_RECIPE,
		...(name ? { title: name } : {}),
		...(ingredients?.length ? { ingredients } : {}),
	}
}

function importAnswer(kind: ImportKind, prompt: string): Record<string, unknown> {
	if (kind === "extract") return namedRecipe(prompt)
	if (kind === "intelligence")
		return { makesSense: true, gaps: [], suggestions: [], reconstructedSections: [] }
	// grounding: every field supported, arrays sized to the recipe in the prompt
	const recipeJson = prompt
		.slice(prompt.lastIndexOf("Extracted recipe:") + "Extracted recipe:".length)
		.trim()
	let ingredients = FAKE_RECIPE.ingredients.length
	let steps = FAKE_RECIPE.steps.length
	try {
		const r = JSON.parse(recipeJson) as { ingredients?: unknown[]; steps?: unknown[] }
		ingredients = r.ingredients?.length ?? ingredients
		steps = r.steps?.length ?? steps
	} catch {}
	return {
		title: true,
		servings: true,
		times: true,
		ingredients: Array(ingredients).fill(true),
		steps: Array(steps).fill(true),
	}
}

let seq = 0
const usage = {
	input_tokens: 10,
	output_tokens: 10,
	total_tokens: 20,
	input_tokens_details: { cached_tokens: 0 },
	output_tokens_details: { reasoning_tokens: 0 },
}

function outputItem(plan: Plan, n: number) {
	if (plan.kind === "text")
		return {
			type: "message",
			id: `msg_${n}`,
			role: "assistant",
			status: "completed",
			content: [{ type: "output_text", text: plan.text, annotations: [] }],
		}
	return {
		type: "function_call",
		id: `fc_${n}`,
		call_id: `call_${plan.name}_${n}`,
		name: plan.name,
		arguments: JSON.stringify(plan.args),
		status: "completed",
	}
}

function sse(events: Item[]): Response {
	const body = events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("")
	return new Response(body, {
		headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
	})
}

function streamEvents(plan: Plan, model: string, n: number): Item[] {
	const created = Math.floor(Date.now() / 1000)
	const id = `resp_${n}`
	const ev: Item[] = [
		{
			type: "response.created",
			sequence_number: 0,
			response: { id, created_at: created, model, status: "in_progress" },
		},
	]
	const item = outputItem(plan, n)
	if (plan.kind === "text") {
		ev.push({
			type: "response.output_item.added",
			output_index: 0,
			item: { type: "message", id: item.id, role: "assistant", status: "in_progress", content: [] },
		})
		ev.push({
			type: "response.content_part.added",
			item_id: item.id,
			output_index: 0,
			content_index: 0,
			part: { type: "output_text", text: "", annotations: [] },
		})
		for (const chunk of plan.text.match(/.{1,16}/g) ?? [])
			ev.push({
				type: "response.output_text.delta",
				item_id: item.id,
				output_index: 0,
				content_index: 0,
				delta: chunk,
			})
		ev.push({
			type: "response.output_text.done",
			item_id: item.id,
			output_index: 0,
			content_index: 0,
			text: plan.text,
		})
	} else {
		ev.push({
			type: "response.output_item.added",
			output_index: 0,
			item: { ...item, arguments: "", status: "in_progress" },
		})
		ev.push({
			type: "response.function_call_arguments.delta",
			item_id: item.id,
			output_index: 0,
			delta: item.arguments,
		})
		ev.push({
			type: "response.function_call_arguments.done",
			item_id: item.id,
			output_index: 0,
			arguments: item.arguments,
		})
	}
	ev.push({ type: "response.output_item.done", output_index: 0, item })
	ev.push({
		type: "response.completed",
		response: {
			id,
			created_at: created,
			model,
			status: "completed",
			output: [item],
			usage,
			incomplete_details: null,
		},
	})
	return ev.map((e, i) => ({ ...e, sequence_number: i }))
}

async function log(entry: Item) {
	try {
		const f = Bun.file(logPath)
		const prev = (await f.exists()) ? await f.text() : ""
		await Bun.write(
			logPath,
			`${prev}${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`,
		)
	} catch {}
}

const server = Bun.serve({
	hostname: "127.0.0.1",
	port,
	async fetch(req) {
		const url = new URL(req.url)
		if (req.method === "GET" && url.pathname === "/health")
			return Response.json({ ok: true, fake: "openai" })
		if (req.method !== "POST") return new Response("not found", { status: 404 })
		const body = (await req.json().catch(() => ({}))) as Item
		const model = String(body.model ?? "fake-model")
		const n = ++seq

		if (url.pathname === "/v1/responses") {
			const format = (body.text as Item | undefined)?.format as Item | undefined
			const { lastUser, outputs } = turnState(body.input)
			const tools = Array.isArray(body.tools)
				? (body.tools as Item[]).map((t) => String(t.name ?? t.type))
				: []
			const plan: Plan =
				format?.type === "json_schema" ? { kind: "text", text: "{}" } : decide(lastUser, outputs)
			await log({
				path: url.pathname,
				model,
				stream: body.stream === true,
				lastUser: lastUser.slice(0, 200),
				step: outputs.map((o) => o.name),
				lastOutput: outputs.at(-1)?.output.slice(0, 600),
				tools: tools.length,
				plan: plan.kind === "call" ? plan.name : "text",
			})
			if (body.stream === true) return sse(streamEvents(plan, model, n))
			const item = outputItem(plan, n)
			return Response.json({
				id: `resp_${n}`,
				object: "response",
				created_at: Math.floor(Date.now() / 1000),
				model,
				status: "completed",
				output: [item],
				usage,
				incomplete_details: null,
			})
		}

		if (url.pathname === "/v1/chat/completions") {
			const messages = Array.isArray(body.messages) ? (body.messages as Item[]) : []
			const prompt = textOf(messages.filter((m) => m.role === "user").at(-1)?.content)
			const kind = importPromptKind(prompt)
			const content = kind ? JSON.stringify(importAnswer(kind, prompt)) : CANNED_TEXT
			await log({
				path: url.pathname,
				model,
				stream: body.stream === true,
				importKind: kind ?? "none",
				prompt: prompt.slice(0, 160),
			})
			const msg = { role: "assistant", content }
			// usage.cost = 0 so the import cost ledger records a free call, never a worst-case estimate.
			const u = { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20, cost: 0 }
			if (body.stream === true) {
				const chunk = {
					id: `chatcmpl_${n}`,
					object: "chat.completion.chunk",
					created: Math.floor(Date.now() / 1000),
					model,
					choices: [{ index: 0, delta: msg, finish_reason: "stop" }],
					usage: u,
				}
				return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, {
					headers: { "content-type": "text/event-stream" },
				})
			}
			return Response.json({
				id: `chatcmpl_${n}`,
				object: "chat.completion",
				created: Math.floor(Date.now() / 1000),
				model,
				choices: [{ index: 0, message: msg, finish_reason: "stop" }],
				usage: u,
			})
		}

		await log({ path: url.pathname, model, unhandled: true })
		return Response.json(
			{
				error: { message: `fake-openai: ${url.pathname} not faked`, type: "invalid_request_error" },
			},
			{ status: 404 },
		)
	},
})

console.log(`fake-openai listening on http://${server.hostname}:${server.port} (log: ${logPath})`)
