// The pictures people go by: Buna gives everyone an animal, since it can't know what anybody looks like,
// and a person may take another animal or a face instead. Each is cropped to fill a circle
// (public/art/people/<key>.webp, 256 px). The name always stands beside it.

export const ANIMALS = [
	"sheep",
	"pig",
	"duck",
	"rabbit",
	"hen",
	"cow",
	"hedgehog",
	"snail",
	"squirrel",
	"toucan",
	"crab",
	"turtle",
] as const

export const FACES = [
	"face-1",
	"face-2",
	"face-3",
	"face-4",
	"face-5",
	"face-6",
	"face-7",
	"face-8",
] as const

/** The next free animal, in order: the backend hands them out the same way. */
export function freeAnimal(taken: readonly string[]): string {
	const free = ANIMALS.find((animal) => !taken.includes(animal))
	return free ?? (ANIMALS[taken.length % ANIMALS.length] as string)
}
