// The scripts that install a self-hosted Buna (self-host/INSTALL.md).
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { describe, expect, test } from "vitest"
import { answers, pushCommand, reason, runsHere } from "./lib/self-host.ts"

describe("the backend setup talks to", () => {
	test("runs on this computer, or somewhere else", () => {
		expect(runsHere("anonymous:anonymous-buna-web")).toBe(true)
		expect(runsHere("local:local-me-buna")).toBe(true)
		expect(runsHere("dev:happy-animal-123")).toBe(false)
		expect(runsHere(undefined)).toBe(false)
	})

	test("answers while it runs, and not once it has stopped", async () => {
		const server = createServer((_, response) => response.end("precompiled"))
		await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening))
		const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
		expect(await answers(url)).toBe(true)
		await new Promise((closed) => server.close(closed))
		expect(await answers(url)).toBe(false)
		expect(await answers(undefined)).toBe(false)
	})
})

test("the functions are pushed, except beside the `npx convex dev` that already does it", () => {
	expect(pushCommand(false, "anonymous:anonymous-buna-web")).toBeUndefined()
	expect(pushCommand(false, "dev:happy-animal-123")).toEqual(["dev", "--once"])
	expect(pushCommand(false, undefined)).toEqual(["dev", "--once"])
	expect(pushCommand(true, "dev:happy-animal-123")).toEqual(["deploy", "-y"])
})

describe("why a call failed", () => {
	test("is what the backend said, not where in the code", () => {
		const said = [
			'✖ Failed to run function "tools:addCatalog":',
			"ConvexError: [Request ID: 0cb1] Server Error",
			'Uncaught ConvexError: {"code":"unclaimed","message":"This Buna has no owner."}',
			"    at ownersWorld (../self-host/convex/tools.ts:19:3)",
			"    at async retrying (../self-host/convex/lib/world.ts:63:11)",
			"",
			"",
			"  Called by client",
		].join("\n")
		expect(reason(said)).toBe("This Buna has no owner.")
	})

	test("is the CLI's own last words otherwise", () => {
		expect(reason("one\ntwo\n✖ No CONVEX_DEPLOYMENT set\n")).toBe(
			"one\ntwo\n✖ No CONVEX_DEPLOYMENT set",
		)
	})
})
