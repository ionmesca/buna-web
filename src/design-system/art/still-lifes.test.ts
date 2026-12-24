import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { STAGE, STILL_LIVES, type StillLifeLayer } from "./still-lifes"

const scenes = Object.entries(STILL_LIVES) as Array<[string, readonly StillLifeLayer[]]>

describe.each(scenes)("still life %s", (_name, layers) => {
	it("rests inside its stage", () => {
		for (const layer of layers) {
			expect(layer.x).toBeGreaterThanOrEqual(0)
			expect(layer.y).toBeGreaterThanOrEqual(0)
			expect(layer.x + layer.w).toBeLessThanOrEqual(STAGE.width)
			expect(layer.y + layer.h).toBeLessThanOrEqual(STAGE.height)
		}
	})

	it("has settled within a second", () => {
		for (const layer of layers) expect((layer.delay ?? 0) + layer.ms).toBeLessThanOrEqual(1000)
	})

	it("has its pictures", () => {
		for (const layer of layers)
			expect(existsSync(`public/art/still-lifes/${layer.src}.webp`)).toBe(true)
	})
})
