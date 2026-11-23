// Boot never ends on a blank page (ADR 0003): missing config opens Setup, and a backend that fails
// to start says so calmly with what to check.
import { expect, test } from "vitest"
import { boot } from "./providers"

const ready = {
	status: "ready" as const,
	convexUrl: "https://example.convex.cloud",
	convexSiteUrl: "https://example.convex.site",
	appOrigins: [],
	auth: "convex-site" as const,
	voice: false,
}

test("a backend that fails to start shows a calm failure, not a blank page", async () => {
	const booted = await boot({
		config: () => ready,
		create: async () => {
			throw new Error("connection refused")
		},
	})
	expect(booted).toEqual({ status: "failed", message: "connection refused" })
})

test("missing config still opens Setup", async () => {
	const booted = await boot({
		config: () => ({ status: "missing", missing: ["convexUrl"] }),
		create: async () => {
			throw new Error("never called")
		},
	})
	expect(booted).toEqual({ status: "setup", missing: ["convexUrl"] })
})
