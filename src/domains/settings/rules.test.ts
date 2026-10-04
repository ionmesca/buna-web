// Settings rules: invite wording and links, who may leave or be managed. Pure; the expected values
// are written out, never recomputed.
import { describe, expect, test } from "vitest"
import {
	billingVisible,
	canLeaveHousehold,
	emailCard,
	inviteExpiryLabel,
	inviteLink,
	keyCards,
	mcpAddress,
	memberMenu,
	shortToken,
} from "./rules"

const HOUR = 3_600_000
const NOW = Date.UTC(2026, 9, 4, 12)

describe("inviteExpiryLabel", () => {
	test.each([
		[NOW - 1, "Expired"],
		[NOW, "Expired"],
		[NOW + 30 * 60_000, "Expires in <1h"],
		[NOW + 41 * HOUR, "Expires in 41h"],
		[NOW + 47 * HOUR + 59 * 60_000, "Expires in 47h"],
		[NOW + 48 * HOUR, "Expires in 2d"],
		[NOW + 6 * 24 * HOUR + 5 * HOUR, "Expires in 6d"],
	])("%i reads %s", (expiresAt, label) => {
		expect(inviteExpiryLabel(expiresAt, NOW)).toBe(label)
	})
})

test("a token shows its last eight characters", () => {
	expect(shortToken("inv_8f2a9c1e51820c77")).toBe("…51820c77")
	expect(shortToken("abc")).toBe("abc")
})

test("an invite link points at this app's join page with the token encoded", () => {
	expect(inviteLink("https://buna.example.org", "tok en/1")).toBe(
		"https://buna.example.org/join?token=tok%20en%2F1",
	)
	expect(inviteLink("http://localhost:5173/", "abc")).toBe("http://localhost:5173/join?token=abc")
})

describe("canLeaveHousehold", () => {
	const ana = { userId: "u_ana", role: "owner" as const }
	const chris = { userId: "u_chris", role: "member" as const }
	const mia = { userId: "u_mia", role: "owner" as const }

	test("a member can leave", () => {
		expect(canLeaveHousehold([ana, chris], "u_chris")).toBe(true)
	})
	test("a sole owner hands the household on first", () => {
		expect(canLeaveHousehold([ana, chris], "u_ana")).toBe(false)
	})
	test("an owner beside another owner can leave", () => {
		expect(canLeaveHousehold([ana, chris, mia], "u_ana")).toBe(true)
	})
	test("the last person in a household cannot leave it", () => {
		expect(canLeaveHousehold([chris], "u_chris")).toBe(false)
	})
	test("someone not on the list (still loading) sees no Leave", () => {
		expect(canLeaveHousehold([ana, chris], "u_other")).toBe(false)
	})
})

describe("memberMenu", () => {
	const chris = { userId: "u_chris", role: "member" as const }
	const mia = { userId: "u_mia", role: "owner" as const }

	test("an owner can make a member an owner or remove them", () => {
		expect(memberMenu(chris, { meId: "u_ana", iAmOwner: true })).toEqual(["make_owner", "remove"])
	})
	test("another owner can only be removed", () => {
		expect(memberMenu(mia, { meId: "u_ana", iAmOwner: true })).toEqual(["remove"])
	})
	test("nobody manages themselves, and members manage nobody", () => {
		expect(memberMenu(chris, { meId: "u_chris", iAmOwner: true })).toEqual([])
		expect(memberMenu(mia, { meId: "u_chris", iAmOwner: false })).toEqual([])
	})
})

describe("billingVisible (native billing blindness)", () => {
	const live = {
		billingEnabled: true,
		plan: "cloud_plus",
		usage: { agentCalls: 12, voiceMinutes: 3, imports: 1, activeRecipes: 40 },
		limits: { agentCallsPerPeriod: 200, voiceMinutesPerPeriod: 60, importsPerPeriod: 50 },
	}
	test("shows only when billing is on with a known plan and full usage and limits", () => {
		expect(billingVisible(live)).toBe(true)
	})
	test.each([
		["self-hosted", { ...live, plan: "self_host" }],
		["billing off", { ...live, billingEnabled: false }],
		["an unknown plan", { ...live, plan: "enterprise" }],
		["no usage", { ...live, usage: undefined }],
		["a missing limit", { ...live, limits: { agentCallsPerPeriod: 200 } }],
		["nothing", null],
	])("stays hidden for %s", (_, status) => {
		expect(billingVisible(status)).toBe(false)
	})
})

test("the MCP address is the backend site's /mcp", () => {
	expect(mcpAddress("https://api.example.org")).toBe("https://api.example.org/mcp")
	expect(mcpAddress("http://127.0.0.1:3211/")).toBe("http://127.0.0.1:3211/mcp")
})

describe("key cards (status only)", () => {
	const status = {
		agentKeySet: true,
		voiceKeySet: false,
		emailKeySet: false,
		webSearchKeySet: false,
		invitesSent: false,
	}
	test("each provider says whether its key is set on the server, and how to set it", () => {
		expect(keyCards(status).map((card) => [card.id, card.set, card.envName, card.command])).toEqual(
			[
				["agent", true, "OPENROUTER_API_KEY", "npx convex env set OPENROUTER_API_KEY <your key>"],
				["voice", false, "OPENAI_API_KEY", "npx convex env set OPENAI_API_KEY <your key>"],
				["webSearch", false, "TAVILY_API_KEY", "npx convex env set TAVILY_API_KEY <your key>"],
			],
		)
	})
	test("with OpenAI set, the OpenRouter card says its own key is unknown, and why", () => {
		// The server reports OpenRouter and OpenAI together, so with OpenAI set this key could be
		// either. The badge describes the key, like its siblings; the line says why it can't tell,
		// and claims nothing about which provider runs (the server chooses that separately).
		const both = { ...status, agentKeySet: true, voiceKeySet: true }
		const [agent] = keyCards(both)
		expect(agent).toMatchObject({ id: "agent", set: false, state: "unknown" })
		expect(agent?.line).toMatch(/^Your OpenAI key is set, and the server reports the two together/)
		expect(agent?.line).not.toMatch(/using your OpenAI key|runs on/)
		expect(keyCards({ ...status, agentKeySet: true, voiceKeySet: false })[0]).toMatchObject({
			set: true,
			state: "set",
		})
		expect(keyCards({ ...status, agentKeySet: false })[0]).toMatchObject({ state: "not-set" })
	})
	test("email is its own card, with the sender and the live switch the backend also needs", () => {
		const card = emailCard(status)
		expect(card).toMatchObject({ id: "email", set: false, envName: "RESEND_API_KEY" })
		expect(card.also?.map((step) => step.command.split(" ")[4])).toEqual([
			"RESEND_FROM",
			"RESEND_LIVE",
		])
	})
})
