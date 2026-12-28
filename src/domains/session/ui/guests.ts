// Who sits at the table on the sign-in page, and what each one gets. Places are in units of the scene
// (930 wide, table.css), eyes in % of the guest's square. The pictures come without eyes: the page
// draws those, so that everyone can look, blink and close them. The snail is always last.

type Eye = readonly [x: number, y: number]
type Tool = readonly [name: "fork" | "knife", x: number, y: number]

export interface Guest {
	name: string
	x: number
	y: number
	size: number
	eyes: readonly Eye[]
	/** White eyes on a dark face. */
	pale?: boolean
	/** Who can't wait, and what they knock on the table. */
	tools?: readonly Tool[]
}

export const COMPANY: readonly Guest[] = [
	{ name: "duck", x: -26, y: 74, size: 312, eyes: [[35.5, 38.5]], tools: [["fork", 26, 42]] },
	{
		name: "sheep",
		x: 138,
		y: 14,
		size: 372,
		eyes: [
			[44, 55.5],
			[51.8, 55.5],
		],
		pale: true,
	},
	{
		name: "pig",
		x: 338,
		y: 58,
		size: 336,
		eyes: [[27.2, 27.8]],
		tools: [
			["fork", 21, 42],
			["knife", 63, 42],
		],
	},
	{
		name: "rabbit",
		x: 520,
		y: 50,
		size: 312,
		eyes: [
			[34.8, 59.1],
			[52.1, 59.1],
		],
	},
	{ name: "squirrel", x: 676, y: 56, size: 336, eyes: [[17.9, 38.2]], tools: [["fork", 50, 43]] },
]

export const SNAIL: Guest = {
	name: "snail",
	x: 742,
	y: 196,
	size: 196,
	eyes: [
		[17.2, 57.7],
		[24.2, 57.7],
	],
}

/** One dish for each digit of the code, from the first guest to the last. */
export const DISHES = [
	"borscht",
	"fattoush",
	"ratatouille",
	"caprese",
	"pancakes",
	"curry",
] as const

export const guestPicture = (name: string) => `/art/guests/${name}.webp`
