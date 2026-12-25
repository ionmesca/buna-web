// Recipe Import's file route against a scripted fetch (no network): one reserve then one upload
// with the bearer, each answer read as what a person can do next, and the route's own sentence
// kept when it refused the file.
import { ConvexError } from "convex/values"
import { expect, test } from "vitest"
import { createImportFiles } from "./import-files"

const SITE = "https://site.example"
const HOME = { householdId: "home_1" }
const PDF = {
	blob: new Blob([new Uint8Array(8)]),
	contentType: "application/pdf",
	name: "Soup.pdf",
}

function setup(
	answers: Array<Response | Error>,
	options: { token?: string | null; reserve?: Error } = {},
) {
	const calls: Array<{ url: string; auth: string | null; type: string | null }> = []
	const names: Array<string | undefined> = []
	const files = createImportFiles({
		siteUrl: SITE,
		getToken: async () => (options.token === undefined ? "token_1" : options.token),
		reserve: async (householdId, name) => {
			if (options.reserve) throw options.reserve
			names.push(`${householdId}:${name}`)
			return `slot_${names.length}`
		},
		fetch: async (input, init) => {
			const headers = new Headers(init?.headers)
			calls.push({
				url: String(input),
				auth: headers.get("authorization"),
				type: headers.get("content-type"),
			})
			const next = answers.shift()
			if (!next || next instanceof Error) throw next ?? new Error("no answer scripted")
			return next
		},
	})
	return { files, calls, names }
}

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

test("reserves a slot named for the file, then posts the bytes to it with the bearer", async () => {
	const { files, calls, names } = setup([json(200, { outcome: "finalized" })])
	expect(await files.upload(PDF, HOME)).toEqual({ ok: true, sessionId: "slot_1" })
	expect(names).toEqual(["home_1:Soup.pdf"])
	expect(calls).toEqual([
		{
			url: `${SITE}/api/v1/import/upload?sessionId=slot_1`,
			auth: "Bearer token_1",
			type: "application/pdf",
		},
	])
})

test.each([
	[json(401, {}), { ok: false, trouble: "signed_out" }],
	[
		json(403, { error: "That upload is not yours to finish." }),
		{ ok: false, trouble: "refused", message: "That upload is not yours to finish." },
	],
	[json(410, {}), { ok: false, trouble: "expired" }],
	[json(429, { code: "rate_limited" }), { ok: false, trouble: "quota" }],
	[json(409, { reason: "commit_failed" }), { ok: false, trouble: "unavailable" }],
	[json(503, {}), { ok: false, trouble: "unavailable" }],
	[new Error("offline"), { ok: false, trouble: "unavailable" }],
	[
		json(400, {
			error: "Buna reads up to 12 pages at a time. Send fewer pages.",
			reason: "page_limit_exceeded",
		}),
		{
			ok: false,
			trouble: "refused",
			message: "Buna reads up to 12 pages at a time. Send fewer pages.",
		},
	],
])("reads each answer as what to do next", async (answer, expected) => {
	expect(await setup([answer]).files.upload(PDF, HOME)).toEqual(expected)
})

test("sends nothing signed out, and says why a slot couldn't be had", async () => {
	const out = setup([], { token: null })
	expect(await out.files.upload(PDF, HOME)).toEqual({ ok: false, trouble: "signed_out" })
	expect(out.calls).toEqual([])
	const full = setup([], { reserve: new ConvexError({ code: "quota_exceeded" }) })
	expect(await full.files.upload(PDF, HOME)).toEqual({ ok: false, trouble: "quota" })
	expect(full.calls).toEqual([])
})
