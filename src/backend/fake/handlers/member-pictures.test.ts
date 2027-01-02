// Nobody in a household is only a letter: without a photo each member goes by one of Buna's own pictures.
import { expect, test } from "vitest"
import { createFakeDb } from "../db"
import { memberRows } from "./household"
import { fakeHandlers } from "./index"

function home() {
	const db = createFakeDb(() => 1000)
	const household = db.insert("households", { name: "Ana's Kitchen" })
	const join = (name: string, joinedAt: number) => {
		const userId = db.insert("users", { name })
		db.insert("householdMembers", {
			...{ householdId: household, userId, joinedAt },
			...{ role: joinedAt === 1 ? "owner" : "member", isDefault: true },
		})
		return userId
	}
	const pictures = () =>
		Object.fromEntries(memberRows(db, household).map((row) => [row.displayName, row.picture]))
	return { db, join, pictures }
}

test("each gets an animal of their own, in the order they joined", () => {
	const { db, join, pictures } = home()
	join("Chris", 2)
	join("Ana", 1)
	expect(pictures()).toEqual({ Ana: "sheep", Chris: "pig" })
	// The account button says the same.
	const me = fakeHandlers["users:getCurrentUser"] as (ctx: object, args: object) => object
	expect(me({ db, now: () => 1000 }, {})).toMatchObject({ name: "Ana", picture: "sheep" })
})

test("what they chose in the welcome stays theirs", () => {
	const { db, join, pictures } = home()
	const ana = join("Ana Lupu", 1)
	join("Chris Doe", 2)
	join("Sam", 3)
	db.insert("kitchenPeople", { name: "Mum", picture: "face-3", userId: ana })
	db.insert("kitchenPeople", { name: "chris", picture: "snail" })
	db.insert("kitchenPeople", { name: "Mia", picture: "sheep" })
	expect(pictures()).toEqual({ "Ana Lupu": "face-3", "Chris Doe": "snail", Sam: "pig" })
})
