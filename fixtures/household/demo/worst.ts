// The demo household with the least kind data a real one could have: German compounds, a caption from
// Instagram for a title, two dishes of one name, pictures that are gone, a bake of 25 steps. The longest
// values are the longest the backend takes (200 letters for a title) or the longest in Buna's own catalog.
// `?demo=worst` shows it, `?demo=one` a household with one of everything. Nobody in it is real.
import type { FakeDb } from "../../../src/backend/fake"
import type { SeededHousehold } from "../index"
import { shift } from "../plan"
import { sitting } from "./chat"
import { recipeCalled } from "./cookbook"
import { recipeBody, type StepNote } from "./notation"

const DAY = 86_400_000
const HOUR = 3_600_000

/** The longest title in Buna's catalog. */
const BURGER = "Caramelised onion and blue cheese burger with garlic shoestring fries"
const PAN = "Vegetarische Kichererbsen-Süßkartoffel-Kokosmilch-Pfanne"
const STRIPS = "Hähnchengeschnetzeltes"
const CAPTION =
	"THE BEST Creamy One-Pot Tuscan Chicken Pasta you will EVER make 🍝🔥 (20 minutes, kid approved!!)"

/** What the demo's dishes are called here. */
const CALLED: Record<string, string> = {
	"Red lentil dal": PAN,
	Shakshuka: STRIPS,
	"Tomato and bread soup": CAPTION,
	"Crispy tofu bowl": "Phở bò tái chín",
	"Lemon farfalle": BURGER,
	"Miso salmon": "Pho",
	"Miso glazed salmon": "Banana bread",
	"Pea and mint soup": "Banana bread",
	"Greek salad": "مقلوبة الدجاج والباذنجان",
	"Mushroom risotto": "番茄炒蛋",
	"Fish tacos": 'Mum\'s "Sunday" roast & gravy <3',
	"Beef ragu with pappardelle": "Schweinemedaillons mit Pilzrahmsauce und Spätzle",
	"Weeknight chicken pie": "Ciorbă de perișoare cu smântână și ardei iute, ca la mama acasă",
	"Old-school lasagne": "Donauwellen-Käsekuchen-Schnitten",
	"Lentil curry": "Tarte fine aux pommes, caramel au beurre salé et crème fraîche",
}

const CUISINES = [
	"Modern European",
	"Middle Eastern",
	"Scandinavian",
	"italian",
	"Italian",
	"Deutsch",
]
const TAGS = [
	["things-the-kids-actually-eat-on-a-weeknight", "Resteverwertung", "Quick", "quick"],
	[
		"Weihnachtsbäckerei",
		"Freezer",
		"Batch",
		"Vegan",
		"Budget",
		"BBQ",
		"Picnic",
		"Spicy",
		"Mum",
		"2024",
	],
	["J", "For when my in-laws come to stay and nobody wants to cook"],
]

/** A photo wider than high and not of the dish, as some pages offer. */
const PANORAMA = "/art/photo-bands/basil-in-leaf.webp"

const LONG_STEP =
	"Warm the milk until it is just hand-warm, crumble in the yeast with a spoonful of the sugar and leave it somewhere warm for ten minutes until it foams. Meanwhile rub the butter into the flour with cold fingertips, add the rest of the sugar, the salt, the spices and the zest, and make a well in the middle. Pour in the yeast and the egg and bring it together with a wooden spoon, then knead for a good ten minutes until the dough comes away from the bowl, springs back when you press it and no longer sticks to your hands. If it is still wet, add flour a spoonful at a time."

const FILLING: StepNote[] = Array.from({ length: 14 }, (_, at) => ({
	text: [
		"Fold.",
		"Turn it a quarter and fold again.",
		"Cover it with a cloth.",
		"Brush off the loose flour.",
	][at % 4] as string,
}))

/** Cook at its hardest: a timer of every length, five in one step, a step of one word and one of 560 letters. */
const BAKE = recipeBody("bake", {
	serves: 1,
	times: [1, 2880],
	skill: "hard",
	description: "Aus dem Backbuch meiner Großmutter, abgeschrieben im Winter 1987.",
	ingredients: [
		"# Vorteig und Gewürzmischung für den Christstollen nach Großmutter",
		"1.5 kg Plain flour",
		"0.125 tsp Sea salt",
		"0.333 cup Sugar",
		"1 Eggs",
		"~250 g Butter, cold and cut into cubes as small as you have the patience for",
		"Olive oil",
		"1250 ml Whole milk",
		"# Füllung",
		"400 g Almonds",
		"2 tbsp Sugar",
		"1 pinch Nutmeg",
	],
	steps: [
		"# Vorteig und Gewürzmischung für den Christstollen nach Großmutter",
		{
			text: LONG_STEP,
			uses: ["Plain flour", "Sea salt", "Sugar", "Eggs", "Butter", "Whole milk"],
			timers: [
				["Cook garlic with half the spice blend", 90],
				["Finish potatoes after removing beans", 1],
				["Check each beef cut for tenderness", 1440],
				["Hefe", 0.5],
				["Butter", 10],
			],
			tip: "Großmutter swore by a cold kitchen and warm hands. Not the other way round, or the butter melts and the whole thing is a Fladenbrot.",
		},
		{ text: "Wait.", timers: [["Ruhezeit", 1440]] },
		"# Füllung",
		{
			text: "Roll the Marzipanrohmasse with the sugar. The video shows it better than I can: https://www.instagram.com/reel/DEx4mpl3xYz/?igsh=MzRlODBiNWFlZA==&utm_source=qr",
			uses: ["Almonds", "Sugar", "Nutmeg"],
			timers: [
				["Marzipan", 2],
				["Oven", 15],
			],
		},
		...FILLING,
		"Dust with sugar.",
	],
	kitchenTools: [
		{
			key: "loaf-tin",
			name: "Loaf tin",
			size: { value: [30, 11, 7], unit: "cm" },
			needed: true,
			count: 2,
			steps: [0],
		},
		{ key: "mixer", name: "Mixer", needed: true, steps: [0] },
		{ key: "ice-cream-maker", name: "Ice cream maker", needed: true, steps: [2] },
		{ key: "food-processor", name: "Food processor", needed: true, steps: [2] },
	],
})

/** What its ingredients are called, which the demo's larder doesn't know. */
const FOODS: Record<string, string> = {
	"Olive oil": "Pumpkin-seed oil, extra-virgin olive oil or sunflower oil",
	"Whole milk": "Vollmilch",
	Almonds: "Marzipanrohmasse",
	Nutmeg: "Kardamom",
}

function dressRecipes(db: FakeDb) {
	for (const [was, title] of Object.entries(CALLED)) db.patch(recipeCalled(db, was)._id, { title })
	db.patch(recipeCalled(db, "Baked lemon cheesecake")._id, {
		...BAKE,
		ingredients: BAKE.ingredients.map((row) => {
			const displayName = FOODS[row.displayName] ?? row.displayName
			return { ...row, displayName, name: displayName.toLowerCase() }
		}),
		title: "Dresdner Christstollen mit Marzipan nach dem Rezept meiner Großmutter Hildegard",
	})
	for (const [at, recipe] of db.all("recipes").entries()) {
		db.patch(recipe._id, {
			cuisine: CUISINES[at % CUISINES.length],
			tags: TAGS[at % TAGS.length],
			...(at % 7 === 1
				? { imageUrl: "/photo-that-is-gone.webp", cutoutUrl: undefined, cutoutThumbUrl: undefined }
				: {}),
			...(at % 7 === 3
				? { imageUrl: PANORAMA, cutoutUrl: undefined, cutoutThumbUrl: undefined }
				: {}),
			...(at % 9 === 2 ? { times: { total: 1 } } : {}),
			...(at % 9 === 5 ? { times: { total: 30_240 } } : {}),
		})
	}
}

/** Dinner tonight is the dish with the longest German name, so Chat opens on it. */
function dressTonight(db: FakeDb, householdId: string, today: string) {
	const recipe = recipeCalled(db, PAN)
	for (const slot of db.all("mealSlots"))
		if (slot.date === today && slot.mealType === "dinner") db.delete(slot._id)
	db.insert("mealSlots", {
		householdId,
		date: today,
		mealType: "dinner",
		title: PAN,
		recipeId: recipe._id,
		status: "accepted",
	})
}

const plannedAs = (recipe: Record<string, unknown>, date: string) => ({
	kind: "plan_slot",
	operation: "add",
	date,
	mealType: "dinner",
	recipeTitle: recipe.title,
	imageUrl: recipe.imageUrl,
	status: "accepted",
})

const suggested = (recipe: Record<string, unknown>, date: string, reason?: string) => {
	const id = `card_${recipe._id}`
	return {
		id,
		kind: "recipe_recommendation",
		state: "recommended",
		title: recipe.title,
		subtitle: "Dinner",
		date,
		mealType: "dinner",
		reason,
		recipeId: recipe._id,
		recipeSlug: recipe.slug,
		imageUrl: recipe.imageUrl,
		allowedActions: ["accept"],
		actions: [
			{
				id: "accept",
				kind: "accept",
				label: "Use",
				mutation: "agent/proposals:acceptRecommendation",
				args: { recommendationId: id },
			},
		],
	}
}

const TABLE = `| Gericht | Zeit | Portionen | Kalorien pro Portion |
| --- | --- | --- | --- |
| ${PAN} | 45 min | 4 | 1.284 |
| Pho | 1 min | 1 | 0 |`

const PASTED = `Can you save this one? https://www.instagram.com/reel/DEx4mpl3xYz/?igsh=MzRlODBiNWFlZA==&utm_source=qr ${"She says: brown the butter, do NOT walk away, then flour, then milk, a little at a time. ".repeat(12)}`

function dressChat(db: FakeDb, now: number, today: string) {
	for (const session of db.all("agentSessions"))
		if (session.filedAt === undefined) db.patch(session._id, { filedAt: now - 5 * HOUR })
	const named = (title: string) => recipeCalled(db, title)
	for (let daysAgo = 90; daysAgo > 9; daysAgo -= 1)
		sitting(db, { start: now - daysAgo * DAY, filed: now - (daysAgo - 1) * DAY }, [
			{ ask: daysAgo % 3 ? "ok" : PASTED, reply: "Done." },
		])
	sitting(db, { start: now - HOUR, expires: now + 3 * HOUR }, [
		{ ask: PASTED, reply: TABLE },
		{
			ask: "k",
			reply: "I planned them.",
			with: {
				appliedActions: [
					...[STRIPS, "Schweinemedaillons mit Pilzrahmsauce und Spätzle", "Pho", BURGER].map(
						(title, at) => plannedAs(named(title), shift(today, at + 9)),
					),
					{
						kind: "shopping_sync",
						operation: "add",
						summary: "Added Pumpkin-seed oil to your shopping list",
					},
				],
			},
		},
		{
			ask: "Und was noch?",
			reply: "Vier Ideen.",
			with: {
				results: [
					suggested(
						named(CAPTION),
						shift(today, 14),
						"Aleksandra Wiśniewska-Kowalczyk loved it twice in December, it uses up the 1,284 g of chicken in the freezer, and nobody has to stand at the stove for longer than it takes to lay the table.",
					),
					suggested(named("Donauwellen-Käsekuchen-Schnitten"), shift(today, 15)),
					suggested(named("番茄炒蛋"), shift(today, 16), "Quick."),
					suggested(named("مقلوبة الدجاج والباذنجان"), shift(today, 17)),
				],
			},
		},
	])
}

export function seedWorst(db: FakeDb, { householdId, userIds }: SeededHousehold, at: number) {
	const now = Math.floor(at / HOUR) * HOUR
	const today = new Date(at).toLocaleDateString("en-CA")
	db.patch(householdId, { name: "Wohngemeinschaft Oberhauser-Wettstein & Kinder" })
	db.patch(userIds.ana, {
		name: "Aleksandra Wiśniewska-Kowalczyk",
		email: "aleksandra.wisniewska@northwind-industries-holdings.example.com",
		image: "/photo-that-is-gone.webp",
	})
	db.patch(userIds.chris, { name: "Jo" })
	db.patch(userIds.mia, { name: "🦊 Đặng Thị Ngọc Hân" })
	dressRecipes(db)
	dressTonight(db, householdId, today)
	dressChat(db, now, today)
}

/** One of everything: one person, one recipe of one step and one thing in it, one past chat. */
export function seedOne(db: FakeDb, { householdId, userIds }: SeededHousehold, at: number) {
	for (const row of db.all("householdMembers")) if (row.userId !== userIds.ana) db.delete(row._id)
	db.insert("recipes", {
		householdId,
		slug: "toast",
		title: "Toast",
		tags: ["Quick"],
		cuisine: "British",
		...recipeBody("Toast", {
			serves: 1,
			times: [0, 1],
			ingredients: ["1 slices Sourdough bread"],
			steps: [{ text: "Toast it.", uses: ["Sourdough bread"], timers: [["Toast", 1]] }],
		}),
	})
	sitting(db, { start: at - 2 * DAY, filed: at - DAY }, [{ ask: "Hi", reply: "Hi." }])
}
