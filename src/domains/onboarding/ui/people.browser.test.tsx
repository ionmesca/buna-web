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

	test("refused, it goes from the page again and a line says why; Next doesn't go on past it", async () => {
		const { fake, button, told, steps, titled, type, safety } = await open({
			seed: sits("Leo"),
			step: "food",
		})
		await button("Leo").click()
		fake.failNext("kitchen:updatePerson", fakeDomainError("busy", "Try again."))
		await type("kiwi")
		await button("Next").click()
		await expect.poll(() => told).toEqual(["Try again."])
		await expect.element(button("Leo")).not.toMatchTextContent("No kiwi")
		await expect.element(button("Nothing")).not.toHaveAttribute("aria-disabled")
		expect(steps).toEqual(["food"])
		await type("kiwi")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no kiwi")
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
