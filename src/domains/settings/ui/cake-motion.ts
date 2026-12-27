// How the pavlova is put together, on the compositor: every piece's own movement over the picture.
import { BERRIES, CAKE, type CakeLayer, cakeSrc, fallFrames, springFrames } from "./plan-cake"

const at = (stage: HTMLElement, layer: CakeLayer) =>
	stage.querySelector<HTMLElement>(`[data-layer=${layer.file}]`)

/** The berries fall, the pile growing from the middle. `sooner` ms earlier. */
function dropBerries(stage: HTMLElement, sooner = 0): Array<Promise<unknown> | undefined> {
	return BERRIES.map((berry, i) => {
		const turn = i % 2 ? 14 : -14
		return at(stage, berry)?.animate(
			fallFrames(1, (above, t) => ({
				translate: `0 calc(${-above} * var(--cake-drop))`,
				rotate: `${above * turn}deg`,
				opacity: Math.min(1, t * 5),
			})),
			{ duration: 460, delay: berry.at - sooner, fill: "both" },
		).finished
	})
}

/** The whole cake from the nest: it puffs up, and the berries drop. */
export async function putTogether(stage: HTMLElement): Promise<void> {
	const cake = at(stage, CAKE)
	cake?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, fill: "both" })
	await Promise.all([
		cake?.animate(
			// Starts the size and place of the nest; wide before tall, the way it spreads.
			springFrames(0.26, (v) => ({
				scale: `${v} ${v - (1 - v) * 0.02}`,
				translate: `0 ${(1 - v) * -18.4}%`,
			})),
			{ duration: 900, delay: CAKE.at, fill: "both" },
		).finished,
		...dropBerries(stage),
	])
}

/** Only the last step: the cake waits with its cream on, and the berries drop. */
export async function topOff(stage: HTMLElement): Promise<void> {
	await Promise.all(dropBerries(stage, 440))
}

/** One picture, here and ready to draw. One that can't come says so itself, where it is shown. */
export async function arrived(file: string): Promise<void> {
	const image = new Image()
	image.src = cakeSrc(file)
	await image.decode().catch(() => {})
}

/** How long the layers may take to load before the finished cake simply shows. */
const PATIENCE_MS = 4000

/** Every picture in the stage, ready to draw; rejects when one fails or they take too long. */
export function ready(stage: HTMLElement, patience = PATIENCE_MS): Promise<unknown> {
	const images = [...stage.querySelectorAll("img")]
	return Promise.race([
		Promise.all(images.map((image) => image.decode())),
		new Promise((_, reject) => setTimeout(reject, patience)),
	])
}
