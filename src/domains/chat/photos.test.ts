// A photo in Chat on the fake backend: it goes up once and the turn names its slot; the thread shows
// it, local first and saved after; a lost upload answer is probed, never re-reserved; words changed
// after the bytes went up ask for the photo again; the tray keeps one photo, holds it while it is on
// its way, and lets it go when Chat moves to someone else.
import { expect, test } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { api, type ChatAbout, type ChatTransport } from "@/backend"
import { createFakeBackend, createFakePhotos, createScriptedChat, FAKE_NOW } from "@/backend/fake"
import { chatPageSchema } from "@/backend/schemas/chat"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../fixtures/household"
import { scriptedTurns, seedChat } from "../../../fixtures/household/chat"
import { chatActions } from "./index"
import { PHOTO_GONE, STAGING_COPY, type StagedPhoto } from "./photo"
import { createPhotoTray, sharedPhotoTray } from "./photo-tray"
import { threadRows } from "./rows"
import { bindChatStore } from "./session"
import { enterChatScope } from "./status"

let household = 0

function photo(id = "photo_1"): StagedPhoto {
	const blob = new Blob([new Uint8Array(2048).fill(7)], { type: "image/jpeg" })
	return { id, blob, contentType: "image/jpeg", preview: `blob:preview-${id}`, name: "receipt.jpg" }
}

/** `refuseFirst`: the first turn is refused before Buna takes it, after its photo went up. */
async function setup(options: { refuseFirst?: boolean } = {}) {
	// A fresh scope per test: the shared tray starts empty, as it does for a new household.
	household += 1
	enterChatScope({ user: "users_ana", household: `households_${household}` })
	const fake = createFakeBackend({ now: () => FAKE_NOW })
	seedChat(fake.db, seedHousehold(fake.db), FAKE_NOW)
	const photos = createFakePhotos(fake.db)
	const script = scriptedTurns(fake.client, [{ reply: "That receipt has milk and eggs." }])
	const scripted = createScriptedChat(script, { photos })
	let refusals = options.refuseFirst ? 1 : 0
	const transport: ChatTransport = {
		...scripted,
		async send(request, handlers) {
			if (refusals-- <= 0) return scripted.send(request, handlers)
			return { status: "failed", code: "busy", message: "Buna is busy.", outcome: "rejected" }
		},
	}
	const store = bindChatStore(transport, () => FAKE_NOW)
	const runner = createRunner({
		registry: createRegistry([...chatActions]),
		client: fake.client,
		screen: createScreenContext(),
		chatMounted: () => true,
	})
	const watch = fake.client.watchQuery(api.agent.chat.listMessages, { limit: 100 })
	watch.onUpdate(() => {})
	const thread = () =>
		threadRows({
			page: chatPageSchema.parse(watch.localQueryResult()),
			live: store.read().turns,
			undone: new Set(),
			undoing: new Set(),
			now: FAKE_NOW,
		})
	const settle = async () => {
		await Promise.all(script.persisted)
		await fake.settle()
	}
	await fake.settle()
	const tray = sharedPhotoTray()
	const ask = (message: string, photoId?: string, operationId?: string, about?: ChatAbout) =>
		runner.run(
			"ask_buna",
			{ message, ...(photoId ? { photo: photoId } : {}), ...(about ? { about } : {}) },
			{ source: "pointer", ...(operationId ? { operationId } : {}) },
		)
	return { fake, photos, store, thread, settle, tray, ask }
}

test("a staged photo goes up once with the words, and the thread shows it, then the saved one", async () => {
	const { photos, thread, settle, tray, ask, fake } = await setup()
	tray.stage(photo())
	const release = fake.hold()
	const sent = await ask("What did I buy?", "photo_1", "ct_receipt")
	expect(sent).toMatchObject({ ok: true })
	expect(photos.reserved).toBe(1)
	// Buna took it, so the photo left the composer.
	expect(tray.read().photo).toBeUndefined()

	const live = thread().find((row) => row.kind === "user" && row.text === "What did I buy?")
	expect(live).toMatchObject({ photo: { kind: "local", url: "blob:preview-photo_1" } })

	release()
	await settle()
	const saved = thread().find((row) => row.kind === "user" && row.text === "What did I buy?")
	expect(saved).toMatchObject({
		photo: { kind: "saved", contentType: "image/jpeg", byteSize: 2048 },
	})
	if (saved?.kind !== "user" || saved.photo?.kind !== "saved") throw new Error("no saved photo")
	const bytes = await photos.load({
		previewPath: saved.photo.path,
		contentType: "image/jpeg",
		byteSize: 2048,
	})
	expect(bytes?.size).toBe(2048)
})

test("a lost upload answer keeps the photo, and Retry probes the same slot: one reservation", async () => {
	const { photos, ask, tray, thread, settle } = await setup()
	tray.stage(photo())
	photos.failNext("unknown")
	const lost = await ask("Is this enough rice?", "photo_1", "ct_rice")
	expect(lost).toMatchObject({
		ok: false,
		code: "photo_unknown",
		message: "Lost connection, so that photo may not have sent. Send it again.",
	})
	expect(thread().find((row) => row.kind === "failed")).toMatchObject({ resend: true, photo: true })

	const again = await ask("Is this enough rice?", "photo_1", "ct_rice")
	expect(again).toMatchObject({ ok: true })
	expect(photos.reserved).toBe(1)
	await settle()
})

test("a refused upload keeps the photo for another try, and the retry sends the same request", async () => {
	const { photos, ask, tray, thread } = await setup()
	tray.stage(photo())
	photos.failNext("unavailable")
	const first = await ask("What is this?", "photo_1", "ct_photo")
	expect(first).toMatchObject({ ok: false, code: "photo_unavailable" })
	expect(tray.read().photo?.id).toBe("photo_1")
	const failed = thread().find((row) => row.kind === "failed")
	expect(failed).toMatchObject({ resend: true, photo: true, retry: "What is this?" })

	const again = await ask("What is this?", "photo_1", "ct_photo")
	expect(again).toMatchObject({ ok: true })
	expect(photos.reserved).toBe(2)
})

test("a turn refused after its photo went up resends the same slot, but changed words need the photo again", async () => {
	const { photos, ask, tray, store } = await setup({ refuseFirst: true })
	tray.stage(photo())
	const first = await ask("Is this fresh?", "photo_1", "ct_fresh")
	expect(first).toMatchObject({ ok: false, code: "busy" })
	expect(tray.read().photo?.id).toBe("photo_1")

	const before = store.read().turns.length
	const changed = await ask("Is this still fresh?", "photo_1", "ct_other")
	expect(changed).toMatchObject({ ok: false, code: "photo_expired", outcome: "not_sent" })
	expect(store.read().turns.length).toBe(before)
	expect(tray.read().note).toBe("That photo is no longer ready. Remove it, then choose it again.")
	expect(photos.reserved).toBe(1)
})

test("the same question at the next step in Cook is a new one: the slot of the last is never its own", async () => {
	const { photos, ask, tray, store } = await setup({ refuseFirst: true })
	tray.stage(photo())
	const at = (step: number) => ({ recipeId: "cake", step })
	await ask("Is it done?", "photo_1", "ct_one", at(0))
	expect(tray.read().envelope).toMatchObject({ clientTurnId: "ct_one", about: at(0) })
	expect(await ask("Is it done?", "photo_1", "ct_one", at(1))).toMatchObject({ ok: false })
	expect(photos.reserved).toBe(1)
	// What was asked at the first step is still there, as it was.
	expect(store.read().turns.map((turn) => turn.about)).toEqual([at(0)])
})

test("Retry on a refused photo turn sends the same request with the same slot", async () => {
	const { photos, ask, tray } = await setup({ refuseFirst: true })
	tray.stage(photo())
	await ask("Is this fresh?", "photo_1", "ct_fresh")
	const again = await ask("Is this fresh?", "photo_1", "ct_fresh")
	expect(again).toMatchObject({ ok: true })
	expect(photos.reserved).toBe(1)
	expect(tray.read().photo).toBeUndefined()
})

test("a photo that is no longer staged is never sent", async () => {
	const { ask, photos } = await setup()
	const sent = await ask("What is this?", "photo_gone")
	expect(sent).toMatchObject({ ok: false, code: "photo_gone", message: PHOTO_GONE })
	expect(photos.reserved).toBe(0)
})

test("the tray keeps one photo, holds it while it is on its way, and drops it with the scope", () => {
	const released: string[] = []
	const tray = createPhotoTray((url) => released.push(url))
	expect(tray.stage(photo("a"))).toBe(true)
	expect(tray.stage(photo("b"))).toBe(false)
	expect(tray.read()).toMatchObject({ photo: { id: "a" }, note: STAGING_COPY.one_only })
	expect(released).toEqual(["blob:preview-b"])

	tray.hold({ photoId: "a", clientTurnId: "ct_a", message: "Hi", inFlight: true })
	expect(tray.remove()).toBe(false)
	expect(tray.read()).toMatchObject({ photo: { id: "a" }, note: STAGING_COPY.being_sent })

	tray.admitted(["ct_a"])
	expect(tray.read().photo).toBeUndefined()
	tray.arm(true)
	expect(tray.read().armed).toBe(true)
	tray.rescope(null, false)
	expect(tray.read()).toEqual({ armed: false })
	expect(released).toEqual(["blob:preview-b", "blob:preview-a"])
})
