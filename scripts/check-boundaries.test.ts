import { describe, expect, test } from "vitest"
import { findBoundaryViolations } from "./check-boundaries.ts"

const rules = (path: string, text: string) =>
	findBoundaryViolations([{ path, text }]).map((v) => v.rule)

describe("network", () => {
	test("only src/backend reaches the network", () => {
		const call = 'export const go = () => fetch("/api/write", { method: "POST" })\n'
		expect(rules("src/domains/plan/data.ts", call)).toEqual(["network"])
		expect(rules("src/backend/client.ts", call)).toEqual([])
	})

	test("every global way to the network is caught", () => {
		const text = [
			'window.fetch("/a")',
			'globalThis.fetch("/b")',
			'new WebSocket("wss://c")',
			'new EventSource("/d")',
			"new XMLHttpRequest()",
			'navigator.sendBeacon("/e")',
			"const f = fetch",
		].join("\n")
		expect(rules("src/shell/Frame.tsx", text)).toEqual(Array(7).fill("network"))
	})

	test("comments, strings, types and properties named like a global are not network calls", () => {
		const text = [
			"// fetch the plan from the backend",
			'const label = "fetch"',
			"type Socket = WebSocket",
			"type Get = typeof fetch",
			"const query = { fetch: true }",
			"query.fetch",
		].join("\n")
		expect(rules("src/domains/plan/data.ts", text)).toEqual([])
	})
})

describe("keyboard", () => {
	test("window and document key listeners live only in the shortcuts module", () => {
		const text = [
			'window.addEventListener("keydown", onKey)',
			'document.addEventListener("keyup", onKey)',
			"document.onkeydown = onKey",
		].join("\n")
		expect(rules("src/shell/Frame.tsx", text)).toEqual(Array(3).fill("key-listener"))
		expect(rules("src/actions/shortcuts.ts", text)).toEqual([])
	})

	test("a key listener on an element is local handling, allowed anywhere", () => {
		const text = [
			'input.addEventListener("keydown", onKey)',
			"// window.addEventListener('keydown', onKey)",
			'const hint = "window.addEventListener(\\"keydown\\")"',
		].join("\n")
		expect(rules("src/domains/chat/ui/Composer.tsx", text)).toEqual([])
	})
})
