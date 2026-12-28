import { expect, test } from "vitest"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { picturesIn } from "./dish-pictures"

test("a planned dish's picture is found by its recipe and by its name, the cut-out with it", () => {
	const recipe = (id: string, title: string, more = {}) => ({ _id: id, title, ...more })
	const pictures = picturesIn(
		upcomingCalendarSchema.parse({
			slots: [
				{
					_id: "s1",
					date: "2026-12-28",
					mealType: "dinner",
					status: "accepted",
					recipe: recipe("r1", "Tacos", {
						imageUrl: "tacos.webp",
						cutoutThumbUrl: "tacos-cut.webp",
					}),
					dishesResolved: [
						{
							dishId: "d2",
							status: "accepted",
							recipe: recipe("r2", "Rice", { imageUrl: "rice.webp" }),
						},
					],
				},
			],
		}),
	)
	expect(pictures.get("r1")).toMatchObject({ imageUrl: "tacos.webp", cutoutUrl: "tacos-cut.webp" })
	expect(pictures.get("Rice")).toMatchObject({ imageUrl: "rice.webp" })
	expect(pictures.get("r3")).toBeUndefined()
})
