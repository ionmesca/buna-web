// A small PNG reader (8-bit RGB or RGBA, not interlaced: what Chromium writes), so the icon tests
// can measure the shipped pixels without an image library. node:zlib does the inflating.
import { inflateSync } from "node:zlib"

export interface Png {
	width: number
	height: number
	/** RGBA, 4 bytes per pixel, row-major. */
	rgba: Uint8Array
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** Width and height from the IHDR chunk alone. */
export function pngSize(bytes: Buffer): { width: number; height: number } {
	if (!bytes.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG")
	return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

function paeth(a: number, b: number, c: number) {
	const p = a + b - c
	const pa = Math.abs(p - a)
	const pb = Math.abs(p - b)
	const pc = Math.abs(p - c)
	return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

/** Undoes the per-row filters (PNG spec 9.2), returning the bare rows. */
function unfilter(raw: Buffer, width: number, height: number, channels: number): Uint8Array {
	const stride = width * channels
	const out = new Uint8Array(stride * height)
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)]
		const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
		for (let x = 0; x < stride; x++) {
			const left = x >= channels ? (out[y * stride + x - channels] ?? 0) : 0
			const up = y > 0 ? (out[(y - 1) * stride + x] ?? 0) : 0
			const upLeft = y > 0 && x >= channels ? (out[(y - 1) * stride + x - channels] ?? 0) : 0
			const predictor = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)][filter ?? 0]
			if (predictor === undefined) throw new Error(`unknown PNG filter ${filter}`)
			out[y * stride + x] = ((row[x] ?? 0) + predictor) & 0xff
		}
	}
	return out
}

export function readPng(bytes: Buffer): Png {
	const { width, height } = pngSize(bytes)
	const [bitDepth, colourType, , , interlace] = bytes.subarray(24, 29)
	const channels = colourType === 6 ? 4 : colourType === 2 ? 3 : 0
	if (bitDepth !== 8 || channels === 0 || interlace !== 0)
		throw new Error(`unsupported PNG (depth ${bitDepth}, colour type ${colourType})`)
	const data: Buffer[] = []
	for (let at = 8; at < bytes.length; ) {
		const length = bytes.readUInt32BE(at)
		const type = bytes.toString("latin1", at + 4, at + 8)
		if (type === "IDAT") data.push(bytes.subarray(at + 8, at + 8 + length))
		at += 12 + length
	}
	const pixels = unfilter(inflateSync(Buffer.concat(data)), width, height, channels)
	if (channels === 4) return { width, height, rgba: pixels }
	const rgba = new Uint8Array(width * height * 4)
	for (let i = 0; i < width * height; i++) {
		rgba.set(pixels.subarray(i * 3, i * 3 + 3), i * 4)
		rgba[i * 4 + 3] = 255
	}
	return { width, height, rgba }
}
