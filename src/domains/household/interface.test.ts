// The household interface's expected behaviour (P0.3 stub; S10 drops .fails as it implements).
import { expect, test } from "vitest"
import { readHousehold, setupDone } from "./index"

test.fails("reads the household with the signed-in member's ownership", () => {
	const raw = {
		_id: "households_1",
		name: "Ana's Kitchen",
		defaultServings: 3,
		measurementSystem: "metric",
		ownerId: "users_2",
	}
	expect(readHousehold(raw, "users_2")).toEqual({
		id: "households_1",
		name: "Ana's Kitchen",
		servings: 3,
		measurementSystem: "metric",
		isOwner: true,
	})
})

test.fails("setup is done once every key is set and someone was invited", () => {
	expect(
		setupDone({
			agentKeySet: true,
			emailKeySet: true,
			voiceKeySet: true,
			webSearchKeySet: true,
			invitesSent: true,
		}),
	).toBe(true)
})
