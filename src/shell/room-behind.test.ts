import { expect, test } from "vitest"
import { roomBehind } from "./room-behind"

test("a page every room opens goes back to the nearest room behind it", () => {
	expect(roomBehind(["/shopping", "/library"])).toMatchObject({
		href: "/shopping",
		label: "Shopping",
	})
	expect(roomBehind(["/chat"])).toMatchObject({ href: "/chat", action: "open_ask" })
	// A recipe or Settings on the way is not a room.
	expect(roomBehind(["/recipes/r1", "/settings", "/plan"])).toMatchObject({ href: "/plan" })
})

test("opened from outside, it goes to the Library", () => {
	for (const trail of [undefined, [], ["/settings"], ["/sign-in"]])
		expect(roomBehind(trail)).toMatchObject({ href: "/library", action: "go_library" })
	// Settings has no room of its own.
	expect(roomBehind(undefined, "plan")).toMatchObject({ href: "/plan", action: "go_plan" })
	expect(roomBehind(["/chat"], "plan")).toMatchObject({ href: "/chat" })
})
