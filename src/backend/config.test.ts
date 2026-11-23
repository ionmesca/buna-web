// Runtime config (ADR 0003, plan 1.4): config.js wins over build env; the site URL is derived when
// absent; anything missing or malformed opens Setup instead of crashing.
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { expect, test } from "vitest"
import { deriveSiteUrl, readConfig } from "./config"

test("the site URL is derived from a cloud or local deployment URL", () => {
	expect(deriveSiteUrl("https://example.convex.cloud")).toBe("https://example.convex.site")
	expect(deriveSiteUrl("http://127.0.0.1:3210")).toBe("http://127.0.0.1:3211")
	expect(deriveSiteUrl("https://convex.example.com")).toBeNull()
})

test("config.js wins over build env, and voice is off unless turned on", () => {
	const config = readConfig({
		runtime: { convexUrl: "https://a-1.convex.cloud", voice: "on" },
		env: { convexUrl: "https://b-2.convex.cloud", convexSiteUrl: "https://b-2.convex.site" },
	})
	expect(config).toEqual({
		status: "ready",
		convexUrl: "https://a-1.convex.cloud",
		convexSiteUrl: "https://a-1.convex.site",
		appOrigins: [],
		auth: "convex-site",
		voice: true,
	})
	const envOnly = readConfig({ runtime: {}, env: { convexUrl: "http://127.0.0.1:3210" } })
	expect(envOnly).toMatchObject({
		status: "ready",
		convexSiteUrl: "http://127.0.0.1:3211",
		voice: false,
	})
})

test("the install's own app URL joins the origins backend links may point at", () => {
	const config = readConfig({
		runtime: { convexUrl: "https://a-1.convex.cloud", appUrl: "https://buna.example.com/app" },
		env: {},
	})
	expect(config).toMatchObject({ appOrigins: ["https://buna.example.com"] })
})

test("signs in through this site's own /api/auth only when config.js or the build says so", () => {
	const base = { convexUrl: "https://a-1.convex.cloud" }
	expect(readConfig({ runtime: { ...base, auth: "same-origin" }, env: {} })).toMatchObject({
		auth: "same-origin",
	})
	expect(readConfig({ runtime: { ...base, auth: "elsewhere" }, env: {} })).toMatchObject({
		auth: "convex-site",
	})
	expect(readConfig({ runtime: base, env: { auth: "same-origin" } })).toMatchObject({
		auth: "same-origin",
	})
})

test("missing or malformed values open Setup with what to set", () => {
	expect(readConfig({ runtime: undefined, env: {} })).toEqual({
		status: "missing",
		missing: ["convexUrl", "convexSiteUrl"],
	})
	expect(readConfig({ runtime: { convexUrl: "javascript:alert(1)" }, env: {} })).toEqual({
		status: "missing",
		missing: ["convexUrl", "convexSiteUrl"],
	})
	expect(readConfig({ runtime: { convexUrl: "https://convex.example.com" }, env: {} })).toEqual({
		status: "missing",
		missing: ["convexSiteUrl"],
	})
})

test("the fake backend flag wins, for the no-backend demo and stories", () => {
	expect(readConfig({ runtime: {}, env: { fake: "1" } })).toEqual({ status: "fake", voice: false })
})

test("the HTTP actions address in the deployment field opens Setup instead of a blank page", () => {
	// Convex refuses a .convex.site URL as its deployment URL while connecting, before anything renders.
	expect(
		readConfig({
			runtime: {
				convexUrl: "https://example.convex.site",
				convexSiteUrl: "https://example.convex.site",
			},
			env: {},
		}),
	).toEqual({ status: "missing", missing: ["convexUrl"] })
})

test("shipped config uses the page origin and leaves backend selection to the install", () => {
	const window = { location: { origin: "https://buna.example.com" }, BUNA_CONFIG: undefined }
	runInNewContext(readFileSync(new URL("../../public/config.js", import.meta.url), "utf8"), {
		window,
	})
	expect(window.BUNA_CONFIG).toEqual({ appUrl: "https://buna.example.com" })
})

test("shipped config preserves explicit app and backend overrides", () => {
	const config = {
		appUrl: "https://custom.example.com",
		convexUrl: "https://a-1.convex.cloud",
		convexSiteUrl: "https://api.example.com",
	}
	const window = { location: { origin: "https://buna.example.com" }, BUNA_CONFIG: config }
	runInNewContext(readFileSync(new URL("../../public/config.js", import.meta.url), "utf8"), {
		window,
	})
	expect(window.BUNA_CONFIG).toEqual(config)
})
