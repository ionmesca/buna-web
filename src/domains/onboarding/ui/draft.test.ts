// The onboarding draft in the tab's session: one per signed-in person, gone once onboarding ends.
import { expect, test } from "vitest"
import { createDraftStore } from "./draft"

function memoryStorage(): Storage {
	const items = new Map<string, string>()
	return {
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => [...items.keys()][index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, value),
	}
}

test("a reload in the same tab keeps what this person said", () => {
	const storage = memoryStorage()
	createDraftStore(storage, undefined, "user_ana").update({ text: "Me and Sam" })
	expect(createDraftStore(storage, undefined, "user_ana").get().text).toBe("Me and Sam")
})

test("someone else signing in on the same tab starts from nothing", () => {
	const storage = memoryStorage()
	createDraftStore(storage, undefined, "user_ana").update({
		text: "Me and Sam",
		picks: [{ item: "Peanuts", who: "Everyone" }],
	})
	expect(createDraftStore(storage, undefined, "user_ben").get()).toEqual({
		text: "",
		picks: [],
		leftOut: [],
		asked: false,
	})
})

test("finishing clears it, so a later visit starts fresh", () => {
	const storage = memoryStorage()
	const store = createDraftStore(storage, undefined, "user_ana")
	store.update({ text: "Me and Sam", asked: true })
	store.clear()
	expect(store.get().text).toBe("")
	expect(storage.length).toBe(0)
})
