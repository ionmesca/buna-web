// The scripts that install a self-hosted Buna (self-host/INSTALL.md).
import { readdirSync, readFileSync } from "node:fs"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"
import { describe, expect, test } from "vitest"
import { repoRoot } from "./lib/repo.ts"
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

// `npx convex dev` rewrites this file, so one that is behind shows up as a change in every install.
test("the generated types name every module of the backend", () => {
	const convex = join(repoRoot, "self-host/convex")
	const types = readFileSync(join(convex, "_generated/api.d.ts"), "utf8")
	const modules = readdirSync(convex, { recursive: true, encoding: "utf8" })
		.map((file) => file.replaceAll("\\", "/"))
		.filter(
			(file) =>
				file.endsWith(".ts") && !/^_generated\/|\.(test|d|config)\.ts$|^schema\.ts$/.test(file),
		)
		.map((file) => file.replace(/\.ts$/, ""))
	expect(modules.filter((module) => !types.includes(`"../${module}.js"`))).toEqual([])
})
