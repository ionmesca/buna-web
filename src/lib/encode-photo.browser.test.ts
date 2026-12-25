// The photo that goes up, encoded by a real canvas.
import { expect, test } from "vitest"
import { encodePhoto } from "./encode-photo"

/** A see-through page with one dark line on it, as an app's "copy as image" makes them. */
async function seeThroughPage() {
	const canvas = new OffscreenCanvas(60, 80)
	const context = canvas.getContext("2d")
	context?.fillRect(10, 38, 40, 8)
	return canvas.convertToBlob({ type: "image/png" })
}

async function pixels(photo: Blob) {
	const bitmap = await createImageBitmap(photo)
	const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")
	context?.drawImage(bitmap, 0, 0)
	return (x: number, y: number) => context?.getImageData(x, y, 1, 1).data[0] ?? -1
}

test("a see-through page goes up as dark print on white paper, not on black", async () => {
	const encoded = await encodePhoto(await seeThroughPage())
	if (!encoded) throw new Error("the page encodes")
	const preview = await (await fetch(encoded.preview)).blob()
	URL.revokeObjectURL(encoded.preview)
	for (const photo of [encoded.blob, preview]) {
		const red = await pixels(photo)
		expect(red(3, 3)).toBeGreaterThan(240)
		expect(red(30, 42)).toBeLessThan(40)
	}
})
