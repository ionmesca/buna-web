import { describe, expect, test } from "vitest"
import { type Denylist, scanForLeaks, sha256 } from "./leak-scan.ts"

// Fictional entries only: this file is scanned too, so real denied words can never appear here.
const denylist: Denylist = {
	names: new Set([sha256("rumpelstiltskin")]),
	deployments: new Set([sha256(["brave", "otter", "123"].join("-"))]),
	hosts: new Set([sha256("api.secret.example")]),
}
const scan = (path: string, text: string) =>
	scanForLeaks([{ path, text }], denylist).map((v) => v.rule)

describe("leak-scan", () => {
	test("finds a denied name in any natural casing, in text or in a path", () => {
		expect(scan("docs/a.md", "Thanks, Rumpelstiltskin.")).toEqual(["family-name"])
		expect(scan("fixtures/rumpelstiltskin.ts", "export {}")).toEqual(["family-name"])
	})

	test("ignores mixed-case runs from hashes, and the files exempt from the name rule", () => {
		expect(scan("docs/a.md", "sha512-xRuMpElStIlTsKiNx")).toEqual([])
		expect(scan("LICENSE", "Copyright 2026 Rumpelstiltskin")).toEqual([])
	})

	test("finds denied deployment names and any concrete deployment host", () => {
		const name = ["brave", "otter", "123"].join("-")
		expect(scan("a.ts", `const d = "${name}"`)).toEqual(["deployment-name"])
		const otherHost = `${["calm", "heron", "7"].join("-")}.convex.site`
		expect(scan("a.ts", `fetch("https://${otherHost}")`)).toEqual(["deployment-host"])
		expect(scan("a.ts", 'fetch("https://<your-deployment>.convex.site")')).toEqual([])
	})

	test("finds the denied host but not its look-alikes", () => {
		expect(scan("a.ts", "https://api.secret.example/v1")).toEqual(["production-host"])
		expect(scan("a.ts", "https://www.secret.example/v1")).toEqual([])
	})

	test("allows example and test emails, refuses real-looking ones", () => {
		const real = ["someone", "mailservice.com"].join("@")
		expect(scan("a.ts", `"${real}"`)).toEqual(["email"])
		expect(scan("a.ts", '"ana@example.com" "mia@buna.test" "reviewer@heybuna.com"')).toEqual([])
		expect(scan("a.ts", '"@tanstack/react-router@1.170.41"')).toEqual([])
	})
})
