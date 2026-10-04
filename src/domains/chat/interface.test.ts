// The shared draft (the room, the Ask panel and the "+" field type into one draft). It stays out of
// the interface: index.tsx may hold only metadata and lazy doors (scripts/check-dist.ts).
import { expect, test } from "vitest"
import { createChatDraft, handBack } from "./draft"

test("one draft is shared: what one composer types, the other shows, until it is sent", () => {
	const draft = createChatDraft()
	const seen: string[] = []
	draft.subscribe(() => seen.push(draft.get()))
	draft.set("Plan the next three dinners")
	expect(draft.get()).toBe("Plan the next three dinners")
	draft.clear()
	expect(seen).toEqual(["Plan the next three dinners", ""])
})

test("the draft survives a reload on this device, and a blocked storage keeps it in memory", () => {
	const store = new Map<string, string>()
	const storage = {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => void store.set(key, value),
		removeItem: (key: string) => void store.delete(key),
	}
	createChatDraft(storage).set("Something with squash")
	expect(createChatDraft(storage).get()).toBe("Something with squash")

	const blocked = {
		getItem: () => {
			throw new Error("blocked")
		},
		setItem: () => {
			throw new Error("blocked")
		},
		removeItem: () => {
			throw new Error("blocked")
		},
	}
	const draft = createChatDraft(blocked)
	draft.set("Still here")
	expect(draft.get()).toBe("Still here")
})

test("words a call heard but no request used come back to the draft, after anything typed", () => {
	const draft = createChatDraft()
	handBack(draft, " Remind me to buy ")
	expect(draft.get()).toBe("Remind me to buy")
	draft.set("Saturday is pasta, and ")
	handBack(draft, "add basil")
	expect(draft.get()).toBe("Saturday is pasta, and add basil")
	handBack(draft, "   ")
	expect(draft.get()).toBe("Saturday is pasta, and add basil")
})
