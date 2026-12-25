import { describe, expect, test } from "vitest"
import {
	heldConnection,
	observeConnection,
	type PageVisibility,
	RECONNECT_GRACE_MS,
	RETURN_GRACE_MS,
} from "./connection"
import { createFakeBackend, createFakeClock } from "./fake"

/** A page the test puts to sleep and brings back, as a phone does with an installed app. */
function fakePage(): PageVisibility & { hide(): void; show(): void } {
	let visible = true
	const listeners = new Set<() => void>()
	const turn = (next: boolean) => {
		visible = next
		for (const listener of [...listeners]) listener()
	}
	return {
		visible: () => visible,
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
		hide: () => turn(false),
		show: () => turn(true),
	}
}

async function setup() {
	const clock = createFakeClock()
	const fake = createFakeBackend({ handlers: {} })
	const page = fakePage()
	const connection = observeConnection(fake.client, { clock, page })
	await fake.settle()
	return { fake, clock, page, connection }
}

describe("connection after the page comes back", () => {
	test("a drop while someone is looking says reconnecting after the grace window", async () => {
		const { fake, clock, connection } = await setup()
		expect(connection.get()).toBe("connected")
		fake.setConnection("disconnected")
		clock.advance(RECONNECT_GRACE_MS)
		expect(connection.get()).toBe("reconnecting")
	})

	test("the socket the phone closed while the app slept comes back without a pill", async () => {
		const { fake, clock, page, connection } = await setup()
		page.hide()
		fake.setConnection("disconnected")
		clock.advance(60_000)
		expect(connection.get()).toBe("connected")
		page.show()
		clock.advance(RECONNECT_GRACE_MS + 1500)
		fake.setConnection("connected")
		expect(connection.get()).toBe("connected")
	})

	test("a second drop just after the return (a token renewed) is not shown either", async () => {
		const { fake, clock, page, connection } = await setup()
		page.hide()
		page.show()
		clock.advance(2000)
		fake.setConnection("disconnected")
		clock.advance(RECONNECT_GRACE_MS + 500)
		expect(connection.get()).toBe("connected")
		fake.setConnection("connected")
		expect(connection.get()).toBe("connected")
	})

	test("a reconnect that outlasts the return window says so", async () => {
		const { fake, clock, page, connection } = await setup()
		page.hide()
		fake.setConnection("disconnected")
		page.show()
		clock.advance(RETURN_GRACE_MS - 1)
		expect(connection.get()).toBe("connected")
		clock.advance(1)
		expect(connection.get()).toBe("reconnecting")
		fake.setConnection("connected")
		expect(connection.get()).toBe("connected")
	})

	test("long after the return, a drop gets the ordinary grace again", async () => {
		const { fake, clock, page, connection } = await setup()
		page.hide()
		page.show()
		clock.advance(RETURN_GRACE_MS)
		fake.setConnection("disconnected")
		clock.advance(RECONNECT_GRACE_MS)
		expect(connection.get()).toBe("reconnecting")
	})
})

describe("a presumed open whose session can't be reached", () => {
	/** Whether Convex is still holding every request for a presumed session's first token. */
	function holding(initial: boolean) {
		let value = initial
		const listeners = new Set<() => void>()
		return {
			get: () => value,
			subscribe(listener: () => void) {
				listeners.add(listener)
				return () => listeners.delete(listener)
			},
			set(next: boolean) {
				value = next
				for (const listener of [...listeners]) listener()
			},
		}
	}

	test("says reconnecting once the hold outlasts the return grace, and stops when it ends", async () => {
		const { clock, connection } = await setup()
		const held = holding(true)
		const shown = heldConnection(connection, held, clock)
		clock.advance(RETURN_GRACE_MS - 1)
		expect(shown.get()).toBe("connected")
		clock.advance(1)
		expect(shown.get()).toBe("reconnecting")
		held.set(false)
		expect(shown.get()).toBe("connected")
	})

	test("a session that answers within the grace never shows it", async () => {
		const { clock, connection } = await setup()
		const held = holding(true)
		const shown = heldConnection(connection, held, clock)
		held.set(false)
		clock.advance(RETURN_GRACE_MS)
		expect(shown.get()).toBe("connected")
		expect(heldConnection(connection, holding(false), clock).get()).toBe("connected")
	})
})
