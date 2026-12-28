import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { filesToScan, scanForLeaks } from "./leak-scan.ts"
import { type Denylist, keyedDigest } from "./lib/denylist.ts"

// Fictional entries only: this file is scanned too, so real denied words can never appear here.
const digest = keyedDigest("a test key")
const denylist: Denylist = {
	names: new Set([digest("rumpelstiltskin")]),
	deployments: new Set([digest(["brave", "otter", "123"].join("-"))]),
	hosts: new Set([digest("api.secret.example")]),
	digest,
}
const scan = (path: string, text: string) =>
	scanForLeaks([{ path, text }], denylist).map((v) => v.rule)

describe("leak-scan", () => {
	test("finds a denied name in any natural casing, in text or in a path", () => {
		expect(scan("docs/a.md", "Thanks, Rumpelstiltskin.")).toEqual(["private-name"])
		expect(scan("fixtures/rumpelstiltskin.ts", "export {}")).toEqual(["private-name"])
	})

	test("finds a denied name in the path of a picture", () => {
		const files = filesToScan(["public/rumpelstiltskin.png"])
		expect(scanForLeaks(files, denylist).map((v) => v.rule)).toEqual(["private-name"])
	})

	test("finds a denied name joined to other words, as code writes it", () => {
		for (const name of ["rumpelstiltskinId", "getRumpelstiltskin", "RumpelstiltskinCard"])
			expect(scan("src/a.ts", `const ${name} = 1`)).toEqual(["private-name"])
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

	test("without the denylist (no key), the public rules still run", () => {
		const host = `${["brave", "otter", "123"].join("-")}.convex.cloud`
		const text = `Rumpelstiltskin at https://api.secret.example and https://${host}`
		expect(scanForLeaks([{ path: "docs/a.md", text }]).map((v) => v.rule)).toEqual([
			"deployment-host",
		])
	})

	test("a missing key fails the run where it is expected, and only there", () => {
		const run = (expected: string) =>
			spawnSync("bun", [fileURLToPath(new URL("./leak-scan.ts", import.meta.url))], {
				env: { ...process.env, BUNA_DENYLIST_KEY: "", BUNA_DENYLIST_EXPECTED: expected },
				encoding: "utf8",
			})
		const ours = run("true")
		expect(ours.stdout).toContain("::error::leak-scan: private names")
		expect(ours.status).toBe(1)
		const fork = run("false")
		expect(fork.stdout).toContain("not checked")
		expect(fork.status).toBe(0)
	})

	test("finds service keys by their shape, wherever they appear", () => {
		// Built at runtime so this file never holds a key-shaped string.
		const openai = ["sk", "proj", "q7Rt2Wm9Xb4Kp1Lz8Vn3Hc6Jd"].join("-")
		const convex = `${["prod", "quiet-heron-42"].join(":")}|${"eyJ2Mjo".repeat(5)}`
		expect(scan("docs/setup.md", `Paste ${openai} into Settings.`)).toEqual(["credential"])
		expect(scan("scripts/x.sh", `deploy --key '${convex}'`)).toEqual(["credential"])
		const jwt = ["eyJhbGciOiJSUzI1", "eyJzdWIiOiJrNzE5", "q3Lr8Wm2Xb9Kp4Lz"].join(".")
		expect(scan("fixtures/wire/session.json", `{"token": "${jwt}"}`)).toEqual(["credential"])
	})

	test("a fake key must say so itself; a word elsewhere on the line is no excuse", () => {
		const real = ["sk", "proj", "q7Rt2Wm9Xb4Kp1Lz8Vn3Hc6Jd"].join("-")
		const fake = ["sk", "fake", "local", "0000000000000000"].join("-")
		expect(scan("docs/a.md", `For example: ${real}`)).toEqual(["credential"])
		expect(scan("docs/a.md", `${fake} or ${real}`)).toEqual(["credential"])
		expect(scan("docs/a.md", `export OPENAI_API_KEY=${fake}`)).toEqual([])
	})

	test("finds a credential assigned by name, but not placeholders, expansions, fakes or code", () => {
		const assign = (name: string, value: string) => `${name}=${value}`
		expect(scan(".env.production", assign("BETTER_AUTH_SECRET", "a8f3c91e7b2d4f60"))).toEqual([
			"credential",
		])
		expect(
			scan("scripts/x.sh", `\t${assign("RESEND_API_KEY", '"re_4kT9mQ2xW7"')} bun run`),
		).toEqual(["credential"])
		expect(
			scan("deploy.yml", `  ${["BETTER_AUTH_SECRET", "a8f3c91e7b2d4f60"].join(": ")}`),
		).toEqual(["credential"])
		expect(
			scan(
				"a.sh",
				[
					assign("OPENAI_API_KEY", "fake-local-0000000000"),
					assign("CONVEX_DEPLOY_KEY", '"$CONVEX_DEPLOY_KEY"'),
					assign("CONVEX_DEPLOY_KEY", "<from the dashboard>"),
					assign("BUNA_SECRET_CANARY", "buna-canary-0123456789ab"),
					assign("ADMIN_TOKEN", "process.env.ADMIN_TOKEN"),
					assign("SESSION_TOKEN_TTL", "3600"),
				].join("\n"),
			),
		).toEqual([])
	})

	test("allows example and test emails, refuses real-looking ones", () => {
		const real = ["someone", "mailservice.com"].join("@")
		expect(scan("a.ts", `"${real}"`)).toEqual(["email"])
		expect(scan("a.ts", '"ana@example.com" "mia@buna.test" "reviewer@heybuna.com"')).toEqual([])
		expect(scan("a.ts", '"@tanstack/react-router@1.170.41"')).toEqual([])
	})
})
