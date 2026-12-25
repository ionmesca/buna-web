// Turns a chosen picture into the photo that goes up (native ImportImageNormalizer): decoded upright,
// re-encoded as a JPEG at most 2,048 px on its longest edge, with a small preview made once so a
// strip or a bubble never decodes the full photo. Chat and Recipe Import both send photos this way.

/** Re-encoded before it leaves: a JPEG at most this many pixels on its longest edge. */
export const PHOTO_LONGEST_EDGE = 2048
export const PHOTO_QUALITY = 0.8
/** Twice a 156 px bubble, so the preview stays sharp on a dense screen. */
const PREVIEW_EDGE = 512

/** The size to draw a photo at so its longest edge fits `edge` (never enlarged). */
export function fitWithin(
	width: number,
	height: number,
	edge: number,
): { width: number; height: number } {
	const scale = Math.min(1, edge / Math.max(width, height, 1))
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	}
}

function encode(bitmap: ImageBitmap, edge: number): Promise<Blob | null> {
	const { width, height } = fitWithin(bitmap.width, bitmap.height, edge)
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const context = canvas.getContext("2d")
	if (!context) return Promise.resolve(null)
	// A JPEG has no transparency: without paper under it, a see-through page comes out black.
	context.fillStyle = "white"
	context.fillRect(0, 0, width, height)
	// Small print has to survive the scaling down; the default is the browser's fastest.
	context.imageSmoothingQuality = "high"
	context.drawImage(bitmap, 0, 0, width, height)
	return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY))
}

/** The JPEG to send and an object URL for its preview, or null when the file won't decode. */
export async function encodePhoto(file: Blob): Promise<{ blob: Blob; preview: string } | null> {
	let bitmap: ImageBitmap
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
	} catch {
		return null
	}
	try {
		const [blob, preview] = await Promise.all([
			encode(bitmap, PHOTO_LONGEST_EDGE),
			encode(bitmap, PREVIEW_EDGE),
		])
		if (!blob || !preview) return null
		return { blob, preview: URL.createObjectURL(preview) }
	} finally {
		bitmap.close()
	}
}
