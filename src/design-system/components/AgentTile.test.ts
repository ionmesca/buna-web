import { existsSync } from "node:fs"
import { expect, test } from "vitest"
import { AGENT_MARKS } from "@/lib/agent-sites"
import { AGENT_FACES, faceOf } from "./AgentTile"

// The iPhone works a face out by itself, so the same pairs stand in its SettingsModelTests.swift.
test.each([
	["Home assistant", "avocado"],
	["Kitchen display", "lemon"],
	["home dashboard", "strawberry"],
	["Küchenhilfe", "egg"],
	["Kitchen bot (2)", "aubergine"],
	["Kitchen bot 2", "aubergine"],
	["An agent", "tomato"],
	["Meal helper", "pear"],
	["My agent", "mushroom"],
	["", "avocado"],
])("%s goes by the %s", (name, face) => {
	expect(faceOf(name)).toBe(face)
})

test("every logo and every face has its picture", () => {
	const missing = [...AGENT_MARKS, ...AGENT_FACES.map((face) => `face-${face}`)].filter(
		(file) => !existsSync(`public/art/agents/${file}.webp`),
	)
	expect(missing).toEqual([])
})
