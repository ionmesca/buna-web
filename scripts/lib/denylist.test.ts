import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import {
	deploymentVerdict,
	KEY_NAME,
	keyedDigest,
	openDenylist,
	REFUSED_DEPLOYMENTS,
	readKey,
} from "./denylist.ts"

let dir: string
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "buna-denylist-"))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe("the denylist key", () => {
	test("comes from the environment first, then .env.local", () => {
		const file = join(dir, ".env.local")
		writeFileSync(file, `${KEY_NAME}=from-file\n`)
		expect(readKey({ [KEY_NAME]: "from-env" }, file)).toBe("from-env")
		expect(readKey({}, file)).toBe("from-file")
	})

	test("an empty variable (a fork's CI) or no file means no key", () => {
		const file = join(dir, ".env.local")
		expect(readKey({}, file)).toBeUndefined()
		writeFileSync(file, `${KEY_NAME}=from-file\n`)
		expect(readKey({ [KEY_NAME]: "" }, file)).toBeUndefined()
	})

	test("a wrong key is an error, never a clean scan", () => {
		expect(() => openDenylist("not the key")).toThrow(KEY_NAME)
	})
})

describe("the deployments the guard refuses", () => {
	const digest = keyedDigest("a test key")
	const denylist = {
		names: new Set<string>(),
		deployments: new Set<string>(),
		hosts: new Set<string>(),
		digest,
	}

	test("a listed one is refused, any other is allowed", () => {
		const refused = [digest("quiet-heron-42")]
		expect(deploymentVerdict("quiet-heron-42", denylist, refused)).toBe("refused")
		expect(deploymentVerdict("brave-otter-7", denylist, refused)).toBe("allowed")
	})

	test("both the shared dev and the production deployment are listed", () => {
		expect(REFUSED_DEPLOYMENTS).toHaveLength(2)
	})
})
