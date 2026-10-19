// Turns a chosen file into the photo Chat sends (native ImportImageNormalizer): decoded upright,
// re-encoded as a JPEG at most 2,048 px on its longest edge, with a small preview made once so the
// strip and the bubble never decode the full photo. A file that won't decode is refused here,
// before a byte leaves the device.
import {
	fitWithin,
	PHOTO_LONGEST_EDGE,
	PHOTO_QUALITY,
	type StagedPhoto,
	type StagingTrouble,
	screenEncoded,
	screenFile,
} from "../photo"

/** Twice the bubble's 156 px, so the preview stays sharp on a dense screen. */
const PREVIEW_EDGE = 512

function encode(bitmap: ImageBitmap, edge: number): Promise<Blob | null> {
	const { width, height } = fitWithin(bitmap.width, bitmap.height, edge)
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const context = canvas.getContext("2d")
	if (!context) return Promise.resolve(null)
	context.drawImage(bitmap, 0, 0, width, height)
	return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY))
}

export async function stagePhoto(file: File): Promise<StagedPhoto | StagingTrouble> {
	const early = screenFile(file)
	if (early) return early
	let bitmap: ImageBitmap
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
	} catch {
		return "unreadable"
	}
	try {
		const [blob, preview] = await Promise.all([
			encode(bitmap, PHOTO_LONGEST_EDGE),
			encode(bitmap, PREVIEW_EDGE),
		])
		if (!blob || !preview) return "unreadable"
		const late = screenEncoded(blob)
		if (late) return late
		return {
			id: crypto.randomUUID(),
			blob,
			contentType: "image/jpeg",
			preview: URL.createObjectURL(preview),
		}
	} finally {
		bitmap.close()
	}
}
