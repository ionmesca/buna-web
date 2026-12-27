// The agent address: who may call it, and how it answers clients of the 2026-07-28 MCP version and the
// older ones that open with a handshake.
import { describe, expect, it } from "vitest"
import { type AgentHost, answerMcp, keyOf } from "./mcp"

const KEY = `buna_${"0".repeat(64)}`
const APP = "https://buna.example.com"
const host: AgentHost = {
	tools: async () => [
		{ name: "orient", title: "Start here", description: "", inputSchema: {}, annotations: {} },
	],
	call: async (name) => (name === "orient" ? { text: "{}", isError: false } : undefined),
}
const nobody: AgentHost = { tools: async () => null, call: async () => null }

const post = (body: unknown, headers: Record<string, string> = {}) =>
	new Request(`${APP}/mcp`, {
		method: "POST",
		headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}`, ...headers },
		body: typeof body === "string" ? body : JSON.stringify(body),
	})
const ask = (method: string, params: object = {}) => ({ jsonrpc: "2.0", id: 1, method, params })

const VERSION = "2026-07-28"
const modern = (method: string, params: object = {}, headers: Record<string, string> = {}) =>
	post(ask(method, { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": VERSION } }), {
		"MCP-Protocol-Version": VERSION,
		"Mcp-Method": method,
		...headers,
	})

async function answer(request: Request, from: AgentHost = host) {
	const response = await answerMcp(request, [APP], from)
	const text = await response.text()
	return { status: response.status, body: text ? JSON.parse(text) : undefined, response }
}

describe("who may call", () => {
	it("reads a key only from a bearer header", () => {
		expect(keyOf(post({}))).toBe(KEY)
		expect(keyOf(post({}, { Authorization: `Basic ${KEY}` }))).toBeNull()
		expect(keyOf(new Request(APP))).toBeNull()
	})

	it("asks for a key when there is none that opens anything", async () => {
		const without = post(ask("tools/list"), { Authorization: "" })
		for (const request of [
			without,
			post(ask("tools/list")),
			modern("server/discover"),
			post(ask("nope")),
		]) {
			const { status, response } = await answer(request, nobody)
			expect(status).toBe(401)
			expect(response.headers.get("WWW-Authenticate")).toContain("Bearer")
		}
	})

	it("refuses pages on other websites, and takes its own app and clients without an origin", async () => {
		const from = (origin: string) => answer(post(ask("tools/list"), { Origin: origin }))
		expect((await from("https://elsewhere.example")).status).toBe(403)
		expect((await from("null")).status).toBe(403)
		expect((await from(APP)).status).toBe(200)
		expect((await answer(post(ask("tools/list")))).status).toBe(200)
	})

	it("takes only POST, and one JSON-RPC request of a sane length", async () => {
		expect((await answerMcp(new Request(`${APP}/mcp`), [APP], host)).status).toBe(405)
		expect((await answer(post("{"))).body.error.code).toBe(-32700)
		expect((await answer(post([ask("ping")]))).body.error.code).toBe(-32600)
		expect((await answer(post(`"${"x".repeat(1_000_001)}"`))).status).toBe(413)
	})
})

describe("clients that open with a handshake", () => {
	it("agrees on the version asked for, or offers the newest", async () => {
		const version = async (protocolVersion: string) =>
			(await answer(post(ask("initialize", { protocolVersion })))).body.result.protocolVersion
		expect(await version("2025-06-18")).toBe("2025-06-18")
		expect(await version("2020-01-01")).toBe("2025-11-25")
	})

	it("lists and runs tools, and takes notifications without an answer", async () => {
		expect((await answer(post(ask("tools/list")))).body.result.tools[0].name).toBe("orient")
		expect((await answer(post(ask("tools/call", { name: "orient" })))).body.result).toEqual({
			content: [{ type: "text", text: "{}" }],
			isError: false,
		})
		expect((await answer(post(ask("tools/call", { name: "nope" })))).body.error.code).toBe(-32602)
		const note = await answer(post({ jsonrpc: "2.0", method: "notifications/initialized" }))
		expect(note).toMatchObject({ status: 202, body: undefined })
	})
})

describe("clients of 2026-07-28", () => {
	it("says what this Buna is, and how long to keep the tool list", async () => {
		const { result } = (await answer(modern("server/discover"))).body
		expect(result).toMatchObject({ resultType: "complete", supportedVersions: [VERSION] })
		expect(result.instructions).toContain("Call orient first")
		expect((await answer(modern("tools/list"))).body.result).toMatchObject({
			cacheScope: "private",
			ttlMs: 300_000,
		})
	})

	it("refuses headers that disagree with the request, and versions it doesn't speak", async () => {
		const code = async (request: Request) => (await answer(request)).body.error.code
		expect(await code(modern("tools/list", {}, { "Mcp-Method": "ping" }))).toBe(-32020)
		expect(
			await code(modern("tools/call", { name: "orient" }, { "Mcp-Name": "delete_recipe" })),
		).toBe(-32020)
		expect(
			(await answer(modern("tools/call", { name: "orient" }, { "Mcp-Name": "orient" }))).status,
		).toBe(200)
		const later = post(ask("tools/list"), { "MCP-Protocol-Version": "2030-01-01" })
		expect(await code(later)).toBe(-32022)
		expect((await answer(modern("nope"))).status).toBe(404)
	})
})
