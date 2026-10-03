// The shared draft's expected behaviour (P0.3 stub; S8 drops .fails as it implements).
import { expect, test } from "vitest"
import { createChatDraft } from "./index"

test.fails("one draft is shared: what one composer types, the other shows, until it is sent", () => {
	const draft = createChatDraft()
	const seen: string[] = []
	draft.subscribe(() => seen.push(draft.get()))
	draft.set("Plan the next three dinners")
	expect(draft.get()).toBe("Plan the next three dinners")
	draft.clear()
	expect(seen).toEqual(["Plan the next three dinners", ""])
})
