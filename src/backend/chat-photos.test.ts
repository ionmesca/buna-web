// Chat's photo routes against a scripted fetch (no network): a reserve then one upload; each answer
// read as what a person can do next; a dropped answer probed on the same slot; a retry that never
// reserves again; and a saved photo loaded only from the private preview route, uncached, as saved.
import { expect, test } from "vitest"
import { createChatPhotos, previewPathOk } from "./chat-photos"

const SITE = "https://site.example"
const jpeg = () => new Blob([new Uint8Array(16)], { type: "image/jpeg" })
const PHOTO = { blob: jpeg(), contentType: "image/jpeg" }

type Answer = Response | Error

function setup(answers: Answer[], token: string | null = "token_1") {
	const calls: Array<{ url: string; method: string; auth: string | null; cache?: string }> = []
	let reserved = 0
	const photos = createChatPhotos({
		siteUrl: SITE,
		getToken: async () => token,
		reserve: async () => {
			reserved += 1
			return `slot_${reserved}`
		},
		fetch: async (input, init) => {
			const headers = new Headers(init?.headers)
			calls.push({
				url: String(input),
				method: init?.method ?? "GET",
				auth: headers.get("authorization"),
				...(init?.cache ? { cache: init.cache } : {}),
			})
			const next = answers.shift()
			if (!next || next instanceof Error) throw next ?? new Error("no answer scripted")
			return next
		},
	})
	return { photos, calls, reserved: () => reserved }
}

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

test("a photo is reserved once and posted to its slot with the bearer", async () => {
	const { photos, calls, reserved } = setup([new Response(null, { status: 201 })])
	expect(await photos.upload(PHOTO)).toEqual({ ok: true, sessionId: "slot_1" })
	expect(reserved()).toBe(1)
	expect(calls).toEqual([
		{
			url: `${SITE}/agent/chat/attachments/upload?sessionId=slot_1`,
			method: "POST",
			auth: "Bearer token_1",
		},
	])
})

test("each refusal reads as what the person can do next", async () => {
	const cases: Array<[Response, unknown]> = [
		[new Response(null, { status: 401 }), { ok: false, trouble: "signed_out" }],
		[new Response(null, { status: 410 }), { ok: false, trouble: "expired" }],
		[json(429, { code: "quota_exceeded" }), { ok: false, trouble: "quota" }],
		[new Response(null, { status: 503 }), { ok: false, trouble: "unavailable" }],
		[
			json(413, { error: "That image is too large.", reason: "too_large" }),
			{ ok: false, trouble: "refused", message: "That image is too large." },
		],
		[json(400, { error: "x".repeat(200) }), { ok: false, trouble: "refused" }],
	]
	for (const [answer, expected] of cases) {
		const { photos } = setup([answer])
		expect(await photos.upload(PHOTO)).toEqual(expected)
	}
	expect(await setup([], null).photos.upload(PHOTO)).toEqual({ ok: false, trouble: "signed_out" })
})

test("a dropped answer is probed: a finished slot is a success, a reserved one stays unknown", async () => {
	const done = setup([new Error("network"), new Response(null, { status: 200 })])
	expect(await done.photos.upload(PHOTO)).toEqual({ ok: true, sessionId: "slot_1" })
	expect(done.calls[1]).toMatchObject({
		url: `${SITE}/agent/chat/attachments/preview?sessionId=slot_1`,
		cache: "no-store",
	})

	const open = setup([new Error("network"), new Response(null, { status: 409 })])
	expect(await open.photos.upload(PHOTO)).toEqual({
		ok: false,
		trouble: "unknown",
		sessionId: "slot_1",
	})
})

test("a retry probes the same slot and posts at most once more, never reserving again", async () => {
	const finished = setup([new Response(null, { status: 200 })])
	expect(await finished.photos.upload(PHOTO, { reuse: "slot_9" })).toEqual({
		ok: true,
		sessionId: "slot_9",
	})
	expect(finished.calls.map((c) => c.method)).toEqual(["GET"])

	const reserved = setup([new Response(null, { status: 409 }), new Response(null, { status: 201 })])
	expect(await reserved.photos.upload(PHOTO, { reuse: "slot_9" })).toEqual({
		ok: true,
		sessionId: "slot_9",
	})
	expect(reserved.calls.map((c) => c.method)).toEqual(["GET", "POST"])

	const gone = setup([new Response(null, { status: 410 })])
	expect(await gone.photos.upload(PHOTO, { reuse: "slot_9" })).toEqual({
		ok: false,
		trouble: "expired",
	})
	for (const run of [finished, reserved, gone]) expect(run.reserved()).toBe(0)
})

test("only the private preview route with a message id and an index ever gets the bearer", async () => {
	expect(previewPathOk("/agent/chat/attachments/preview?messageId=m1&index=0")).toBe(true)
	for (const path of [
		"https://elsewhere.example/agent/chat/attachments/preview?messageId=m1&index=0",
		"/agent/chat/attachments/preview?messageId=m1",
		"/agent/chat/attachments/preview?messageId=m1&index=zero",
		"/agent/chat/attachments/preview?messageId=m1&index=0&next=x",
		"/agent/chat/attachments/preview?messageId=m1&messageId=m2",
		"/other?messageId=m1&index=0",
	])
		expect(previewPathOk(path), path).toBe(false)

	const { photos, calls } = setup([])
	expect(
		await photos.load({ previewPath: "/other?a=1", contentType: "image/jpeg", byteSize: 16 }),
	).toBeNull()
	expect(calls).toEqual([])
})

test("a saved photo loads uncached, and only when it is what the row says was saved", async () => {
	const saved = {
		previewPath: "/agent/chat/attachments/preview?messageId=m1&index=0",
		contentType: "image/jpeg",
		byteSize: 16,
	}
	const answer = (headers: Record<string, string>, bytes = 16) =>
		new Response(new Uint8Array(bytes), { status: 200, headers })
	const good = { "content-type": "image/jpeg", "cache-control": "private, max-age=0, no-store" }

	const ok = setup([answer(good)])
	expect((await ok.photos.load(saved))?.size).toBe(16)
	expect(ok.calls[0]).toMatchObject({ auth: "Bearer token_1", cache: "no-store" })

	for (const wrong of [
		answer({ ...good, "content-type": "text/html" }),
		answer({ ...good, "cache-control": "public, max-age=600" }),
		answer(good, 15),
		new Response(null, { status: 404 }),
	])
		expect(await setup([wrong]).photos.load(saved)).toBeNull()
})
