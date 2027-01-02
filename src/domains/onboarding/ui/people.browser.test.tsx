// Who eats here and what they can't, in Chromium on the fake backend: every answer is saved the moment it
// is given, so none is lost however a page is left, whatever an agent writes meanwhile, and whatever
// somebody is called by then. One is only taken back by whoever takes it back.
import "../../../design-system/styles/app.css"
import { beforeEach, describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { type FakeBackend, fakeDomainError } from "@/backend/fake"
import { setUp } from "@/backend/fake/handlers/kitchen"
import { setCantEat } from "@/backend/fake/handlers/kitchen-foods"
import { connectAgent } from "../../../../fixtures/household/first-kitchen"
import { CLAUDE, mount, OWN, type Setup, sits } from "../../../../fixtures/household/first-session"
import { onboardingActions } from "../index"

beforeEach(() => page.viewport(390, 844))

const withFamily = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
const noted = (content: string) => (fake: FakeBackend) => {
	fake.db.insert("contextDocs", { kind: "safety", content, version: 2 })
}
const assuming =
	(...assumed: Array<{ who: string; food: string }>) =>
	({ db }: FakeBackend) => {
		const people = ["Ana", "Leo", "Mia"].map((name) => ({ name }))
		setUp({ db, now: Date.now }, { people, by: CLAUDE, assumed })
	}

/** One of Buna's two pages, with its ways of typing. */
async function open(setup: Setup) {
	const mounted = await mount({ draft: OWN, ...setup })
	const { screen, button } = mounted
	const sentence = screen.getByRole("textbox", { name: "Who eats with you?" })
	const field = screen.getByRole("textbox", { name: "Something else" })
	const name = screen.getByRole("textbox", { name: "Name" })
	const type = async (food: string) => {
		await button("Something else").click()
		await field.fill(food)
	}
	const tapped = async (who: string | RegExp) => {
		await button(who).click()
		await expect.element(screen.getByRole("dialog")).toHaveFocus()
	}
	const people = () =>
		String(mounted.fake.db.all("contextDocs").find((doc) => doc.kind === "people")?.content)
			.split(/\s*## /)
			.filter(Boolean)
	return { ...mounted, sentence, field, name, type, tapped, people }
}

describe("who eats here", () => {
	test("asked again later, everyone the kitchen knows sits there, and nothing is lost", async () => {
		const { screen, button, titled, safety, sentence, people } = await open({
			seed: withFamily,
			step: "table",
		})
		await expect.element(button("Leo")).toBeVisible()
		await sentence.fill("Ida and leo")
		await button("Next").click()
		await expect.element(screen.getByText("No shellfish")).toBeVisible()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no shellfish")
		expect(people()).toEqual(["Ana", "Chris", "Mia", "Leo", "Ida"])
	})

	test("tapped to put a name right, it is saved with the sheet; the allergy goes along", async () => {
		const { screen, button, safety, sentence, name, tapped } = await open({
			seed: withFamily,
			step: "table",
		})
		await tapped("Leo")
		await name.fill("mia")
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("There is already a Mia here.")
		await name.fill("Maximilian")
		await userEvent.keyboard("{Enter}")
		await expect.poll(safety).toBe("- Maximilian: no shellfish")
		await tapped("Ana")
		await expect.element(name).toBeVisible()
		expect(button("Remove").query()).toBeNull()
		await userEvent.keyboard("{Escape}")
		await expect.element(name).not.toBeInTheDocument()
		await sentence.fill("Tom")
		await button("Next").click()
		await expect.element(button(/^Maximilian/)).toMatchTextContent("No shellfish")
	})

	test("somebody who doesn't eat here goes with all of it, and Undo brings all of it back", async () => {
		const { button, safety, tapped, people, told, undo } = await open({
			seed: withFamily,
			step: "table",
		})
		await tapped("Leo")
		await button("Remove").click()
		// Still at the table: in the field, a phone's keyboard would hide Undo.
		await expect.element(button("Ana")).toHaveFocus()
		expect(button("Leo").query()).toBeNull()
		await expect.poll(() => told).toEqual(["Leo removed"])
		expect(people()).toEqual(["Ana", "Chris", "Mia"])
		expect(safety()).toBe("")
		await undo()
		await expect.element(button("Leo")).toBeVisible()
		expect(safety()).toBe("- Leo: no shellfish")
	})

	test("named in the sentence only, a tap leads to the sentence; saved, they are tapped as well", async () => {
		const { button, safety, sentence, name, tapped, people } = await open({ step: "table" })
		await sentence.fill("Tom and the kids")
		await button("Kid 1").click()
		await expect.element(sentence).toHaveFocus()
		await button("Next").click()
		await button(/^Kid 1/).click()
		await button("Milk").click()
		await button("Back").click()
		await expect.element(sentence).toHaveValue("")
		await sentence.fill("Grandma")
		await tapped("Kid 1")
		await name.fill("Noah")
		await userEvent.keyboard("{Escape}")
		await expect.element(button("Grandma")).toBeVisible()
		await expect.poll(safety).toBe("- Noah: no milk")
		await button("Next").click()
		await expect.element(button(/^Noah/)).toMatchTextContent("No milk")
		expect(people()).toEqual(["Ana", "Tom", "Noah", "Kid 2", "Grandma"])
	})

	test("known from a line in the notes only: their allergy stays theirs under another name", async () => {
		const { button, safety, sentence, name, tapped } = await open({
			seed: noted("- Leo: no shellfish\n- Leo: eggs only baked"),
			step: "table",
		})
		await sentence.fill("leo")
		await button("Next").click()
		await expect.element(button(/^Leo/)).toMatchTextContent("No shellfish")
		await expect.element(button(/^Leo/)).toMatchTextContent("Eggs only baked")
		await button("Back").click()
		await tapped("Leo")
		await name.fill("Leonard")
		await userEvent.keyboard("{Enter}")
		await expect.poll(safety).toBe("- Leonard: no shellfish\n- Leonard: eggs only baked")
	})

	test("called something else than your account, you leave its name to somebody else", async () => {
		const { button, sentence, name, tapped, people } = await open({ step: "table" })
		await tapped("Ana")
		await name.fill("Maria")
		await userEvent.keyboard("{Enter}")
		await sentence.fill("Ana and Tom")
		await button("Next").click()
		await button("Ana").click()
		await button("Nuts").click()
		await expect.element(button(/^Ana/)).toMatchTextContent("No nuts")
		await expect.element(button("Maria")).toBeVisible()
		expect(people()).toEqual(["Maria", "Ana", "Tom"])
	})

	test("the browser's Back with the sheet open keeps the name, whatever page it leads to", async () => {
		const { visit, safety, name, tapped, titled, button } = await open({
			seed: withFamily,
			step: "table",
		})
		await tapped("Leo")
		await name.fill("Leonard")
		visit("food")
		await titled("Is there anything someone can't eat?")
		await expect.element(button(/^Leonard/)).toMatchTextContent("No shellfish")
		await expect.poll(safety).toBe("- Leonard: no shellfish")
	})

	test("Back while they are saved wins, and no page is locked for it", async () => {
		const { fake, screen, button, titled, steps, sentence, people } = await open({ step: "table" })
		const release = fake.hold()
		await sentence.fill("Sam")
		await button("Next").click()
		await expect.element(button("Next")).toHaveAttribute("aria-disabled", "true")
		await expect.element(screen.getByRole("status")).toHaveTextContent("Saving…")
		// Nor does Enter go on.
		await userEvent.keyboard("{Enter}")
		await button("Back").click()
		await titled("Who plans with you?")
		await button(/^Buna's own/).click()
		await expect.element(sentence).toHaveValue("Sam")
		await expect.element(button("Next")).not.toHaveAttribute("aria-disabled")
		await sentence.fill("Sam and Tom")
		release()
		await fake.settle()
		expect(steps).toEqual(["table", "who", "table"])
		// What was typed since is not wiped by the answer.
		await expect.element(sentence).toHaveValue("Sam and Tom")
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
		expect(people()).toEqual(["Ana", "Sam", "Tom"])
	})

	test("more than a kitchen seats, or a save that is refused, is said on the page", async () => {
		const { fake, screen, button, sentence, titled } = await open({ step: "table" })
		await sentence.fill("Tom, Ida, Noah, Eva, Max, Pia, Kim, Jan, Ben and Zoe")
		await button("Next").click()
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Name 1 to 10 people.")
		await sentence.fill("Tom")
		fake.failNext("kitchen:setUp", fakeDomainError("busy", "Try again."))
		await button("Next").click()
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Try again.")
		await expect.element(sentence).toHaveValue("Tom")
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
	})
})

describe("what they can't eat", () => {
	test("a tap is saved, however the page is left", async () => {
		const { button, titled, safety } = await open({ seed: sits("Sam"), step: "food" })
		await button("Sam").click()
		await button("Shellfish").click()
		await button("Back").click()
		await titled("Who eats with you?")
		await button("Back").click()
		await button("Claude").click()
		await titled("Send this to Claude")
		expect(safety()).toBe("- Sam: no shellfish")
	})

	test.each([
		["another person", async ({ button }: Opened) => button(/^Sam/).click()],
		["another food", async ({ button }: Opened) => button("Milk").click()],
		["Next", async ({ button }: Opened) => button("Next").click()],
		["Back", async ({ button }: Opened) => button("Back").click()],
		["the browser's Back", async ({ visit }: Opened) => visit("choose")],
	])("a word without Add is theirs for whom it was typed, left by %s", async (_way, leave) => {
		const opened = await open({ seed: sits("Leo", "Sam"), step: "food" })
		await opened.button("Leo").click()
		await opened.type("kiwi")
		await leave(opened)
		await expect.poll(opened.safety).toContain("- Leo: no kiwi")
		expect(opened.safety()).not.toMatch(/(Ana|Sam): no kiwi/)
		await opened.fake.settle()
		expect(String(opened.safety()).match(/kiwi/g)).toHaveLength(1)
	})

	test("the word in the field is no Nothing", async () => {
		const { button, type, field } = await open({ seed: sits("Leo"), step: "food" })
		await expect.element(button("Nothing")).toBeVisible()
		await type("kiwi")
		await expect.element(button("Next")).toBeVisible()
		await field.fill("no allergies")
		await expect.element(button("Nothing")).toBeVisible()
	})

	test("said while alone it is yours; an agent that adds somebody mid-word changes nothing about that", async () => {
		const { ctx, meanwhile, button, field, type, safety, titled } = await open({
			seed: sits(),
			step: "food",
		})
		await button("Nuts").click()
		await type("kiwi")
		meanwhile(() =>
			setUp(ctx, {
				people: [
					{ name: "Ana Maria", you: true },
					{ name: "Mia", cantEat: ["eggs"] },
				],
				askedCantEat: false,
			}),
		)
		await expect.element(button(/^Mia/)).toMatchTextContent("No eggs")
		await expect.element(field).toHaveValue("kiwi")
		await expect.element(field).toHaveFocus()
		await expect.element(button(/^Ana Maria/)).toHaveAttribute("aria-pressed", "true")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Ana Maria: no nuts\n- Mia: no eggs\n- Ana Maria: no kiwi")
	})

	test("nor does the card you get by the first tap, on a page opened before it", async () => {
		const seed = (fake: FakeBackend) => {
			withFamily(fake)
			// An agent wrote down the others, and not whose kitchen it is.
			for (const row of fake.db.all("kitchenPeople"))
				if (row.name === "Ana") fake.db.delete(row._id)
		}
		const { button, field, type, safety, screen } = await open({ seed, step: "food" })
		await button(/^Ana/).click()
		await type("kiwi")
		await userEvent.keyboard("{Enter}")
		await expect.element(button(/^Ana/)).toMatchTextContent("No kiwi")
		await expect.element(button(/^Ana/)).toHaveAttribute("aria-pressed", "true")
		await type("sesame")
		await expect.element(field).toHaveFocus()
		await screen.getByRole("heading", { level: 1 }).click()
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Ana: no kiwi\n- Ana: no sesame")
	})

	test("for everyone and back leaves each what they had, also after one of them was let off", async () => {
		const { ctx, button, safety } = await open({
			seed: (fake) => {
				sits("Leo", "Sam")(fake)
				setCantEat({ db: fake.db, now: Date.now }, "run", "Leo", ["nuts"])
			},
			step: "food",
		})
		await button("Nuts").click()
		await expect.element(button(/^Sam/)).toMatchTextContent("No nuts")
		await button(/^Sam/).click()
		await button("Nuts").click()
		await expect.element(button(/^Sam/)).not.toMatchTextContent("No nuts")
		await button("Everyone").click()
		await button("Nuts").click()
		await expect.element(button(/^Sam/)).toMatchTextContent("No nuts")
		await button("Nuts").click()
		await expect.element(button(/^Sam/)).not.toMatchTextContent("No nuts")
		await expect.poll(safety).toBe("- Leo: no nuts\n- Ana: no nuts")
		expect(ctx.db.all("kitchenPeople")).toHaveLength(3)
	})

	test("what nobody could eat is fine for one of them, and stays with the others", async () => {
		const seed = (fake: FakeBackend) => {
			sits("Leo", "Sam")(fake)
			setCantEat({ db: fake.db, now: Date.now }, "run", "Household", ["pork"])
		}
		const { button, safety, screen, told } = await open({ seed, step: "food" })
		await button(/^Sam/).click()
		await button("Pork").click()
		await expect.element(button(/^Sam/)).not.toMatchTextContent("No pork")
		await expect.poll(safety).toBe("- Ana: no pork\n- Leo: no pork")
		await button(/^Everyone/).click()
		expect(screen.getByRole("button", { name: "Pork", exact: true }).query()).toBeNull()
		expect(told).toEqual([])
	})

	test("where it can't be told whose it is, that is said in full, and it stays", async () => {
		const seed = (fake: FakeBackend) => {
			sits("Leo")(fake)
			const [doc] = fake.db.all("contextDocs").filter((each) => each.kind === "safety")
			const content = "- Household: no pork\n- Grandma: no offal"
			if (doc) fake.db.patch(doc._id, { content })
			else noted(content)(fake)
		}
		const { button, safety, told } = await open({ seed, step: "food" })
		await button(/^Leo/).click()
		await button("Pork").click()
		await expect.poll(() => told).toHaveLength(1)
		expect(told[0]).toMatch(/^This is written down for the whole household.*household's notes\.$/)
		await expect.element(button("Pork")).toHaveAttribute("aria-pressed", "true")
		expect(safety()).toBe("- Household: no pork\n- Grandma: no offal")
	})

	test("one that can't be saved stays in sight, the page says whose it is, and Next tries again first", async () => {
		const { fake, screen, button, told, steps, titled, type, safety } = await open({
			seed: sits("Leo"),
			step: "food",
		})
		await button("Leo").click()
		const refuse = () =>
			fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		refuse()
		await type("kiwi")
		await button("Next").click()
		const line = screen.getByRole("alert")
		await expect.element(line).toHaveTextContent("Couldn't save kiwi for Leo. Try again.")
		await expect.element(button(/^Leo/)).toMatchTextContent("No kiwi")
		await expect.element(button("Next")).not.toHaveAttribute("aria-disabled")
		refuse()
		await button("Next").click()
		await expect.element(button("Next")).not.toHaveAttribute("aria-disabled")
		await expect.element(line).toBeVisible()
		expect(steps).toEqual(["food"])
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no kiwi")
		expect(told).toEqual([])
	})

	test("one that couldn't be saved and is taken back, or whose person leaves, is no trouble any more", async () => {
		const { fake, screen, button, titled, tapped, safety } = await open({
			seed: sits("Leo", "Mia"),
			step: "food",
		})
		const refuse = () =>
			fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		for (const [name, food] of [
			["Leo", "Nuts"],
			["Mia", "Milk"],
		] as const) {
			await button(name).click()
			refuse()
			await button(food).click()
			await expect
				.element(screen.getByRole("alert"))
				.toMatchTextContent(`${food.toLowerCase()} for ${name}`)
		}
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't save nuts for Leo and milk for Mia. Try again.")
		await button("Milk").click()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		await button("Back").click()
		await tapped("Leo")
		await button("Remove").click()
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument()
		await button("Next").click()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("")
	})

	test("the page before says it too, and nobody skips past it unread: the next press tries again and goes", async () => {
		const { fake, screen, button, titled, exits, safety } = await open({
			seed: sits("Leo"),
			draft: { agent: "claude" },
			step: "food",
		})
		await button("Leo").click()
		const release = fake.hold()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await button("Back").click()
		await button("Skip for now").click()
		release()
		const line = screen.getByRole("alert")
		await expect.element(line).toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		expect(exits).toEqual([])
		await button("Back").click()
		await titled("Send this to Claude")
		await expect.element(line).toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		await button("Back").click()
		await titled("Who plans with you?")
		await expect.element(line).toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		await button("Skip for now").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		expect(safety()).toBe("- Leo: no nuts")
	})

	test("a second one that can't be saved is read, too, before anybody leaves", async () => {
		const { fake, screen, button, type, exits } = await open({
			seed: sits("Leo", "Mia"),
			step: "food",
		})
		const refuse = () =>
			fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Leo").click()
		refuse()
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await button("Mia").click()
		const release = fake.hold()
		await type("kiwi")
		refuse()
		await button("Skip for now").click()
		release()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't save kiwi for Mia. Try again.")
		expect(exits).toEqual([])
		await button("Skip for now").click()
		await expect.poll(() => exits).toEqual(["/plan"])
	})

	test("nor is it lost in silence while the kitchen can't be read", async () => {
		const { fake, meanwhile, screen, button, exits } = await open({
			seed: sits("Leo"),
			step: "food",
		})
		await button("Leo").click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		meanwhile(() => fake.failQuery("kitchen:get", fakeDomainError("busy", "Not now.")))
		await expect.element(button("Retry")).toBeVisible()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't save nuts. Try again.")
		expect(exits).toEqual([])
	})

	test("whoever presses Skip and then Back isn't taken away once it is saved", async () => {
		const { fake, button, titled, steps, exits, safety } = await open({
			seed: sits("Leo"),
			step: "table",
		})
		await button("Next").click()
		await button("Leo").click()
		const release = fake.hold()
		await button("Nuts").click()
		await button("Back").click()
		await button("Skip for now").click()
		await button("Back").click()
		await titled("Who plans with you?")
		release()
		await expect.poll(safety).toBe("- Leo: no nuts")
		await fake.settle()
		await titled("Who plans with you?")
		expect(steps.at(-1)).toBe("who")
		expect(exits).toEqual([])
	})

	test("whoever has read it can leave without it, and an agent that is in hides nothing", async () => {
		const { fake, agentSetsUp, meanwhile, screen, button, exits } = await open({
			seed: sits("Leo"),
			draft: { agent: "claude" },
			step: "food",
		})
		const refuse = () =>
			fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		refuse()
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await button("Back").click()
		await button("Back").click()
		meanwhile(agentSetsUp)
		await expect.element(screen.getByRole("heading", { name: "Claude is in" })).toBeVisible()
		await expect.element(screen.getByRole("alert")).toMatchTextContent("Couldn't save nuts")
		await button("Back").click()
		refuse()
		await button("Skip for now").click()
		await expect.poll(() => exits).toEqual(["/plan"])
	})

	test("whoever is removed and comes back, comes back with what couldn't be saved", async () => {
		const { fake, screen, button, titled, tapped, told, undo, safety } = await open({
			seed: sits("Leo", "Mia"),
			step: "food",
		})
		await button("Leo").click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		const line = screen.getByRole("alert")
		await expect.element(line).toBeVisible()
		await button("Back").click()
		fake.failNext("kitchen:setUp", fakeDomainError("busy", "Not now."))
		await tapped("Leo")
		await button("Remove").click()
		await expect.poll(() => told).toEqual(["Not now."])
		await expect.element(line).toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		await tapped("Leo")
		await button("Remove").click()
		await expect.poll(() => told.at(-1)).toBe("Leo removed")
		await expect.element(line).not.toBeInTheDocument()
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
		const asks = () => {
			const closing = new Event("beforeunload", { cancelable: true })
			window.dispatchEvent(closing)
			return closing.defaultPrevented
		}
		expect(asks()).toBe(false)
		await undo()
		await expect.element(line).toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		expect(asks()).toBe(true)
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no nuts")
	})

	test("a food that couldn't be saved doesn't hide why Next leads nowhere", async () => {
		const { fake, screen, button, sentence, titled } = await open({
			seed: sits("Leo", "Mia"),
			step: "food",
		})
		await button("Leo").click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await button("Back").click()
		await sentence.fill("Tom, Ida, Noah, Eva, Max, Pia, Kim, Jan and Ben")
		await button("Next").click()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't save nuts for Leo. Try again. Name 1 to 10 people.")
		await sentence.fill("Tom")
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
	})

	test("taken back while it was on its way, it isn't there again when it is refused", async () => {
		const { fake, screen, button, titled, safety } = await open({ seed: sits("Leo"), step: "food" })
		await button("Leo").click()
		const release = fake.hold()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await button("Nuts").click()
		release()
		await fake.settle()
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "false")
		expect(screen.getByRole("alert").query()).toBeNull()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("")
	})

	test("an agent took them off the table meanwhile: one press goes on", async () => {
		const { fake, ctx, meanwhile, screen, button, titled, steps } = await open({
			seed: sits("Leo", "Mia"),
			step: "food",
		})
		await button("Leo").click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		meanwhile(() => setUp(ctx, { people: [{ name: "Ana" }, { name: "Mia" }], askedCantEat: false }))
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(steps).toEqual(["food", "choose"])
	})

	test("your own is yours to take back, also once you are written down", async () => {
		const seed = (fake: FakeBackend) => {
			withFamily(fake)
			for (const row of fake.db.all("kitchenPeople"))
				if (row.name === "Ana") fake.db.delete(row._id)
		}
		const { fake, screen, button, safety } = await open({ seed, step: "food" })
		await button(/^Ana/).click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Nuts").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await button("Milk").click()
		await expect.poll(safety).toContain("- Ana: no milk")
		await button("Nuts").click()
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "false")
		await expect.element(screen.getByRole("alert")).not.toBeInTheDocument()
	})

	test("off for everyone takes nothing from somebody who has the name of one who joined", async () => {
		const { button, sentence, tapped, name, safety } = await open({
			seed: sits("Mimi"),
			step: "food",
		})
		await button("Mimi").click()
		await button("Nuts").click()
		await button("Everyone").click()
		await button("Nuts").click()
		await expect.poll(safety).toContain("- Ana: no nuts")
		await button("Back").click()
		await sentence.fill("Mia")
		await button("Next").click()
		await expect.element(button(/^Mia/)).toMatchTextContent("No nuts")
		await button("Back").click()
		await tapped(/^Mia/)
		await button("Remove").click()
		await tapped(/^Mimi/)
		await name.fill("Mia")
		await userEvent.keyboard("{Enter}")
		await button("Next").click()
		await button("Nuts").click()
		await expect.poll(safety).toBe("- Mia: no nuts")
	})

	test("typed in their own words it has its chip, and goes from those it was given to alone", async () => {
		const rule = "Raw onion or coriander"
		const { button, titled, type, safety } = await open({
			seed: (fake) => {
				sits("Leo", "Mia")(fake)
				const doc = fake.db.all("contextDocs").find(({ kind }) => kind === "safety")
				fake.db.patch(String(doc?._id), { content: `- Leo: ${rule}` })
			},
			step: "food",
		})
		await expect.element(button("Everyone")).toHaveAttribute("aria-pressed", "true")
		await type(rule)
		await button("Add").click()
		const chip = button(rule)
		await expect.element(chip).toHaveAttribute("aria-pressed", "true")
		await expect.poll(safety).toBe(`- Leo: ${rule}\n- Ana: ${rule}\n- Mia: ${rule}`)
		// Off, and back as if nothing had been tapped.
		await chip.click()
		await expect.element(chip).toHaveAttribute("aria-pressed", "false")
		await chip.click()
		await expect.element(chip).toHaveAttribute("aria-pressed", "true")
		// Off, and typed again: it holds.
		await chip.click()
		await type(rule)
		await button("Add").click()
		await expect.element(chip).toHaveAttribute("aria-pressed", "true")
		await chip.click()
		await button(/^Leo/).click()
		await expect.element(chip).toHaveAttribute("aria-pressed", "true")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe(`- Leo: ${rule}`)
	})

	test.each(["Next", "the browser's Back"])(
		"tapped off and typed again, it holds for everyone, also when the field is left by %s",
		async (way) => {
			const rule = "Raw onion or coriander"
			const all = ["Ana", "Leo", "Mia"].map((name) => `- ${name}: ${rule}`).join("\n")
			const { button, titled, type, safety, visit } = await open({
				seed: (fake) => {
					sits("Leo", "Mia")(fake)
					const doc = fake.db.all("contextDocs").find(({ kind }) => kind === "safety")
					fake.db.patch(String(doc?._id), { content: all })
				},
				step: "food",
			})
			await button(rule).click()
			await type(rule)
			if (way === "Next") {
				// A phone's press leaves the focus in the field.
				;(button("Next").element() as HTMLElement).click()
				await titled("What would you all eat?")
			} else await visit("table")
			await expect.poll(() => String(safety()).split("\n").sort().join("\n")).toBe(all)
			await new Promise((done) => setTimeout(done, 300))
			expect(String(safety()).split("\n").sort().join("\n")).toBe(all)
		},
	)

	test("on somebody's sheet, a rule tapped off and typed again holds", async () => {
		const rule = "Raw onion or coriander"
		const { button, type, tapped, name, safety } = await open({
			seed: (fake) => {
				sits("Leo")(fake)
				const doc = fake.db.all("contextDocs").find(({ kind }) => kind === "safety")
				fake.db.patch(String(doc?._id), { content: `- Leo: ${rule}` })
			},
			step: "kitchen",
		})
		await tapped(/^Leo/)
		await button(rule).click()
		await type(rule)
		await userEvent.keyboard("{Enter}")
		await expect.element(button(rule)).toHaveAttribute("aria-pressed", "true")
		await userEvent.keyboard("{Escape}")
		await expect.element(name).not.toBeInTheDocument()
		await new Promise((done) => setTimeout(done, 300))
		expect(safety()).toBe(`- Leo: ${rule}`)
	})

	test("off for everyone goes from whoever joined, by their card, and from nobody who said it", async () => {
		const { button, sentence, tapped, told, safety } = await open({
			seed: sits("Leo", "Chris"),
			step: "food",
		})
		for (const who of ["Ana", "Leo"]) {
			await button(who).click()
			await button("Nuts").click()
		}
		await button("Everyone").click()
		await button("Nuts").click()
		await button("Back").click()
		await sentence.fill("Zoe")
		await button("Next").click()
		await expect.element(button(/^Zoe/)).toMatchTextContent("No nuts")
		await button("Back").click()
		await tapped(/^Chris/)
		await button("Remove").click()
		await expect.poll(() => told).toEqual(["Chris removed"])
		await button("Next").click()
		await button("Nuts").click()
		await expect.element(button(/^Zoe/)).not.toMatchTextContent("No nuts")
		await expect.poll(safety).toBe("- Ana: no nuts\n- Leo: no nuts")
	})

	test("off and on again arrive in that order, also when the first one takes longer to set out", async () => {
		let isFirst = true
		const actions = onboardingActions.map((action) => ({
			...action,
			load: async () => {
				const isSlow = action.name === "change_person" && isFirst
				if (isSlow) isFirst = false
				const loaded = await action.load()
				if (isSlow) await new Promise((resolve) => setTimeout(resolve, 200))
				return loaded
			},
		})) as unknown as typeof onboardingActions
		const { button, titled, safety } = await open({
			seed: (fake) => {
				sits("Leo")(fake)
				setCantEat({ db: fake.db, now: Date.now }, "run", "Leo", ["shellfish"])
			},
			step: "food",
			actions,
		})
		await button(/^Leo/).click()
		await button("Shellfish").click()
		await button("Shellfish").click()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no shellfish")
	})

	test("what everyone can't eat holds for whoever joins later, and goes from them as well", async () => {
		const { button, sentence, titled, safety, people } = await open({
			seed: (fake) => {
				sits("Leo")(fake)
				setCantEat({ db: fake.db, now: Date.now }, "run", "Leo", ["fish"])
			},
			step: "food",
		})
		await button("Nuts").click()
		await button("Back").click()
		await sentence.fill("Zoe")
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
		await expect.element(button(/^Zoe/)).toMatchTextContent("No nuts")
		await expect.element(button(/^Zoe/)).not.toMatchTextContent("No fish")
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "true")
		await button("Nuts").click()
		await expect.poll(safety).toBe("- Leo: no fish")
		expect(people()).toEqual(["Ana", "Leo", "Zoe"])
	})

	test("the browser asks before a tab is closed on something that isn't saved", async () => {
		const { fake, button, type, field } = await open({ seed: sits("Leo"), step: "food" })
		const asks = () => {
			const closing = new Event("beforeunload", { cancelable: true })
			window.dispatchEvent(closing)
			return closing.defaultPrevented
		}
		expect(asks()).toBe(false)
		await type("kiwi")
		expect(asks()).toBe(true)
		await field.fill("")
		expect(asks()).toBe(false)
		const release = fake.hold()
		await button("Nuts").click()
		await expect.poll(asks).toBe(true)
		release()
		await expect.poll(asks).toBe(false)
	})

	test("no allergies besides one is that one, not nothing", async () => {
		const { button, titled, type, safety } = await open({ seed: sits("Leo"), step: "food" })
		await button("Leo").click()
		await type("No allergies besides nuts")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: No allergies besides nuts")
	})

	test("the last save that is refused says so on the page, and goes through on the next press", async () => {
		const { fake, screen, button, titled } = await open({ seed: sits("Sam"), step: "food" })
		fake.failNext("kitchen:setUp", fakeDomainError("busy", "Try again."))
		await button("Nothing").click()
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Try again.")
		// The keyboard is where it was.
		await expect.element(button("Nothing")).toHaveFocus()
		await button("Nothing").click()
		await titled("What would you all eat?")
	})

	test("Back while it saves wins: nobody is moved, and what was tapped is on its way", async () => {
		const { fake, button, titled, steps, safety } = await open({ seed: sits("Sam"), step: "food" })
		await button("Sam").click()
		const release = fake.hold()
		await button("Shellfish").click()
		await expect.element(button(/^Sam/)).toMatchTextContent("No shellfish")
		await button("Next").click()
		await expect.element(button("Next")).toHaveAttribute("aria-disabled", "true")
		await button("Back").click()
		await titled("Who eats with you?")
		await button("Next").click()
		await expect.element(button(/^Sam/)).toMatchTextContent("No shellfish")
		await expect.element(button("Next")).not.toHaveAttribute("aria-disabled")
		release()
		await fake.settle()
		expect(steps).toEqual(["food", "table", "food"])
		expect(safety()).toBe("- Sam: no shellfish")
	})

	test("somebody an agent adds while Next is saved stays, and is asked about next", async () => {
		const { fake, ctx, screen, button, titled, steps, safety } = await open({
			seed: sits("Sam"),
			step: "food",
		})
		await button("Sam").click()
		await button("Shellfish").click()
		const release = fake.hold()
		await button("Next").click()
		await expect.element(button("Next")).toHaveAttribute("aria-disabled", "true")
		setUp(ctx, {
			people: [
				{ name: "Ana" },
				{ name: "Sam", cantEat: ["shellfish"] },
				{ name: "Mia", cantEat: ["nuts"] },
			],
			askedCantEat: false,
		})
		release()
		await expect.element(button(/^Mia/)).toMatchTextContent("No nuts")
		await expect.element(screen.getByRole("heading", { level: 1 })).toHaveFocus()
		expect(steps).toEqual(["food", "choose", "food"])
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Sam: no shellfish\n- Mia: no nuts")
	})

	test("fine for everyone after all, and learned again later: it isn't taken back a second time", async () => {
		const { ctx, meanwhile, button, titled, safety } = await open({
			seed: (fake) => {
				noted("- Household: no nuts")(fake)
				sits("Leo")(fake)
			},
			step: "food",
		})
		await button("Nuts").click()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("")
		meanwhile(() => setCantEat(ctx, "run", "Leo", ["nuts"]))
		await button("Back").click()
		await expect.element(button(/^Leo/)).toMatchTextContent("No nuts")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no nuts")
	})

	test("what is known in somebody's own words stands there, so the answer isn't Nothing", async () => {
		const { screen, button, titled, safety, sentence } = await open({
			seed: noted("- Sam: eggs only baked\n- Sam: no fish\n- Everyone: careful with nuts"),
			step: "table",
		})
		await sentence.fill("Sam")
		await button("Next").click()
		await expect.element(screen.getByText("Eggs only baked", { exact: true })).toBeVisible()
		await expect.element(screen.getByText("No fish")).toBeVisible()
		await expect.element(screen.getByText("Careful with nuts")).toBeVisible()
		const before = safety()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe(before)
	})
})

describe("what an agent only assumed", () => {
	test("in many words, or in its own about everybody: yes is taken, once", async () => {
		const long = `severe allergy to peanuts and tree nuts, carries an EpiPen, ${"even traces are dangerous, ".repeat(9)}always ask`
		const { screen, button, titled, safety } = await open({
			seed: assuming({ who: "Leo", food: long }, { who: "Household", food: "eggs unless baked" }),
			step: "food",
		})
		for (const name of [/EpiPen/, /unless baked/]) {
			const ask = screen.getByRole("group", { name })
			await ask.getByRole("button", { name: "Yes" }).click()
			await expect.element(ask).not.toBeInTheDocument()
		}
		await button("Next").click()
		await titled("What would you all eat?")
		const saved = String(safety())
		expect(saved).toMatch(/Leo: severe allergy to peanuts and tree nuts/i)
		expect(saved.replace(/\n- Leo: /g, " ")).toMatch(/always ask/)
		expect(saved.match(/eggs unless baked/gi)).toHaveLength(3)
	})

	test("one that comes when Next is already on its way is not answered by it: it is asked next", async () => {
		const { fake, ctx, screen, button, titled, steps, safety } = await open({
			seed: sits("Leo"),
			step: "food",
		})
		const release = fake.hold()
		await button("Nothing").click()
		await expect.element(button("Nothing")).toHaveAttribute("aria-disabled", "true")
		setUp(ctx, {
			people: [{ name: "Ana" }, { name: "Leo" }],
			by: CLAUDE,
			assumed: [{ who: "Leo", food: "fish" }],
		})
		release()
		const ask = screen.getByRole("group", { name: "Can Leo eat fish?" })
		await expect.element(ask).toHaveFocus()
		await ask.getByRole("button", { name: "No" }).click()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(steps).toEqual(["food", "choose"])
		await expect.element(button(/^Shakshuka/)).toBeVisible()
		expect(button(/^Fish tacos/).query()).toBeNull()
		expect(safety()).toBe("- Leo: no fish")
	})

	test("answered while Next is still being saved, it isn't asked again", async () => {
		let go = () => {}
		const gate = new Promise<void>((resolve) => {
			go = resolve
		})
		const actions = onboardingActions.map((action) => ({
			...action,
			load: async () => {
				if (action.name === "set_up_kitchen") await gate
				return action.load()
			},
		})) as unknown as typeof onboardingActions
		const { ctx, meanwhile, screen, button, titled, safety } = await open({
			seed: sits("Leo"),
			step: "food",
			actions,
		})
		await button("Nothing").click()
		meanwhile(() =>
			setUp(ctx, {
				people: [{ name: "Ana" }, { name: "Leo" }],
				by: CLAUDE,
				assumed: [{ who: "Leo", food: "fish" }],
			}),
		)
		const ask = screen.getByRole("group", { name: "Can Leo eat fish?" })
		await ask.getByRole("button", { name: "Yes" }).click()
		await expect.element(ask).not.toBeInTheDocument()
		go()
		await expect.element(button("Nothing")).not.toHaveAttribute("aria-disabled")
		expect(ask.query()).toBeNull()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("")
	})

	test("one that comes while Next is saved is where the focus goes, and no answer to it", async () => {
		const { fake, ctx, screen, button, steps } = await open({ seed: sits("Leo"), step: "food" })
		const release = fake.hold()
		await button("Leo").click()
		await button("Nuts").click()
		await button("Next").click()
		setUp(ctx, {
			people: [{ name: "Ana" }, { name: "Leo" }],
			by: CLAUDE,
			assumed: [{ who: "Leo", food: "fish" }],
		})
		release()
		await expect.element(screen.getByRole("group", { name: "Can Leo eat fish?" })).toHaveFocus()
		expect(steps).toEqual(["food"])
	})

	test("is asked by the name they have now, and the answer is theirs", async () => {
		const { screen, button, titled, safety, name, tapped } = await open({
			seed: assuming({ who: "Leo", food: "fish" }, { who: "Leo", food: "milk" }),
			step: "table",
		})
		await tapped("Leo")
		await name.fill("Leonard")
		await userEvent.keyboard("{Enter}")
		await button("Next").click()
		const ask = (food: string) => screen.getByRole("group", { name: `Can Leonard eat ${food}?` })
		await ask("milk").getByRole("button", { name: "Yes" }).click()
		await expect.element(ask("milk")).not.toBeInTheDocument()
		await ask("fish").getByRole("button", { name: "No" }).click()
		await expect.poll(safety).toBe("- Leonard: no fish")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leonard: no fish")
	})

	test("answered with yes, it is asked again once somebody else may be meant", async () => {
		const { screen, button, name, tapped } = await open({
			seed: assuming({ who: "Leo", food: "fish" }),
			step: "food",
		})
		const asked = screen.getByRole("group", { name: "Can Leo eat fish?" })
		await asked.getByRole("button", { name: "Yes" }).click()
		await expect.element(asked).not.toBeInTheDocument()
		await button("Back").click()
		await tapped("Mia")
		await name.fill("Mina")
		await userEvent.keyboard("{Enter}")
		await button("Next").click()
		await expect.element(asked).toBeVisible()
		await expect.element(button("Nothing")).toBeDisabled()
	})

	test("one that comes while Next is saved is asked first", async () => {
		const { fake, ctx, screen, button, steps, titled, safety } = await open({
			seed: sits("Leo"),
			step: "food",
		})
		await button("Leo").click()
		const release = fake.hold()
		await button("Milk").click()
		await button("Next").click()
		setUp(ctx, {
			people: [{ name: "Ana" }, { name: "Leo" }],
			assumed: [{ who: "Leo", food: "fish" }],
			askedCantEat: false,
		})
		release()
		const asked = screen.getByRole("group", { name: "Can Leo eat fish?" })
		await expect.element(asked).toBeVisible()
		await fake.settle()
		expect(steps).toEqual(["food"])
		await asked.getByRole("button", { name: "No" }).click()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no milk\n- Leo: no fish")
	})
})

type Opened = Awaited<ReturnType<typeof open>>

describe("on the last page", () => {
	test("what nobody can eat is on each one's sheet, and theirs to change", async () => {
		const { button, tapped, safety } = await open({
			seed: (fake) => {
				sits("Leo")(fake)
				setCantEat({ db: fake.db, now: Date.now }, "run", "Household", ["nuts"])
			},
			step: "kitchen",
		})
		await tapped("Leo")
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "true")
		await button("Nuts").click()
		await expect.poll(safety).toBe("- Ana: no nuts")
	})

	test("an allergy that can't be saved is said on the sheet and the page, and nobody leaves without it", async () => {
		const { fake, screen, button, tapped, exits, safety } = await open({
			seed: sits("Leo"),
			step: "kitchen",
		})
		const refuse = () =>
			fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await tapped("Leo")
		refuse()
		await button("Nuts").click()
		await expect
			.element(screen.getByRole("dialog").getByRole("alert"))
			.toHaveTextContent("Couldn't save nuts for Leo. Try again.")
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument()
		refuse()
		await button("See your plan").click()
		await expect.element(button("See your plan")).not.toHaveAttribute("aria-disabled")
		await expect.element(screen.getByRole("alert")).toBeVisible()
		expect(exits).toEqual([])
		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		expect(safety()).toBe("- Leo: no nuts")
	})

	test("back at the dishes, it is saved first, and they are looked at again before any is planned", async () => {
		const { fake, button, tapped, titled, dinners } = await open({
			seed: ({ db }) => {
				const people = ["Ana", "Leo"].map((name) => ({ name, addFoods: [] }))
				setUp({ db, now: Date.now }, { people, gone: [] })
			},
			step: "kitchen",
		})
		await tapped("Leo")
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await button("Fish").click()
		await userEvent.keyboard("{Escape}")
		await button("Back").click()
		await titled("What would you all eat?")
		await button(/^Fish tacos/).click()
		await button("Plan with these").click()
		await expect.element(button(/^Fish tacos/)).not.toBeInTheDocument()
		await titled("What would you all eat?")
		expect(dinners()).toEqual([])
	})
})
