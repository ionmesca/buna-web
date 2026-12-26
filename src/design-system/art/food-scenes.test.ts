import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { type FoodScene, falling, landing, type Pose, smooth, smoothAt } from "./food-motion"
import { FOOD_SCENES } from "./food-scenes"
import { POPPING } from "./import-scenes"

const scenes = Object.entries<FoodScene>({ ...FOOD_SCENES, popping: POPPING })

/** Width and height from the header of a WebP that has transparency. */
function webpSize(src: string) {
	const file = readFileSync(`public/art/still-lifes/${src}.webp`)
	expect(file.toString("latin1", 12, 16)).toBe("VP8X")
	return { width: file.readUIntLE(24, 3) + 1, height: file.readUIntLE(27, 3) + 1 }
}

const moments = ({ seconds, at }: FoodScene) =>
	Array.from({ length: 121 }, (_, i) => at((i / 120) * seconds))

describe.each(scenes)("food scene %s", (_name, scene) => {
	const rest = scene.at(scene.seconds)

	it("places every sprite, and nothing else, all the way through", () => {
		for (const moment of moments(scene)) {
			expect(Object.keys(moment).sort()).toEqual(Object.keys(scene.sprites).sort())
			for (const { x, y, turn = 0, scale = [1, 1], opacity = 1 } of Object.values(moment)) {
				for (const value of [x, y, turn, ...scale]) expect(value).toSatisfy(Number.isFinite)
				expect(opacity).toBeGreaterThanOrEqual(0)
				expect(opacity).toBeLessThanOrEqual(1)
			}
		}
	})

	it("ends still, with all that shows inside its stage", () => {
		const later: Record<string, Pose> = scene.loops ? scene.at(0) : scene.at(scene.seconds + 0.5)
		for (const [key, sprite] of Object.entries(scene.sprites)) {
			const pose = rest[key] as Pose
			if (pose.opacity === 0) continue
			const after = later[key] as Pose
			expect(Math.abs(after.x - pose.x)).toBeLessThan(0.5)
			expect(Math.abs(after.y - pose.y)).toBeLessThan(0.5)
			expect(Math.abs((after.turn ?? 0) - (pose.turn ?? 0))).toBeLessThan(0.5)
			expect(pose.x - sprite.w / 2).toBeGreaterThanOrEqual(0)
			expect(pose.x + sprite.w / 2).toBeLessThanOrEqual(scene.stage.width)
			expect(pose.y - sprite.h / 2).toBeGreaterThanOrEqual(-1)
			expect(pose.y + sprite.h / 2).toBeLessThanOrEqual(scene.stage.height + 1)
		}
	})

	it("is over in three seconds, unless it goes on for as long as Buna works", () => {
		expect(scene.seconds).toBeLessThanOrEqual(scene.loops ? 4 : 3)
	})

	it("has its pictures, in their own proportions", () => {
		for (const { src, w, h } of Object.values(scene.sprites)) {
			const { width, height } = webpSize(src)
			// A shadow is stretched to what casts it.
			if (src !== "shadow") expect(h / w / (height / width)).toBeCloseTo(1, 1)
		}
	})
})

describe("how things move", () => {
	it("falls from its height to the ground, and stays there", () => {
		expect(falling(0, 90, 0.3)).toBe(90)
		expect(falling(landing(90), 90, 0.3)).toBeCloseTo(0)
		expect(falling(landing(90) + 0.05, 90, 0.3)).toBeGreaterThan(0)
		expect(falling(3, 90, 0.3)).toBe(0)
	})

	it("knows when a smooth move gets somewhere", () => {
		for (const share of [0, 0.2, 0.5, 0.9, 1]) expect(smoothAt(smooth(share))).toBeCloseTo(share)
	})
})
