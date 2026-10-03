// The Done tally (native TallyTag.marks): one pen mark per cook in groups of five (four uprights
// and a slash), two groups to a row, at most three rows (30 marks), rows 46 apart and the block
// centred on the tag. Coordinates live in the drawing's 120 box.
export const TALLY_MAX = 30

export interface TallyMark {
	d: string
	row: number
	group: number
	/** The fifth mark of a group, the slash across the four. */
	slash: boolean
}

const n2 = (value: number) => Math.round(value * 100) / 100

function markPath(x0: number, j: number, dy: number): string {
	if (j === 4)
		return `M${n2(x0 - 6)} ${n2(73 + dy)} C${n2(x0 + 10)} ${n2(66 + dy)} ${n2(x0 + 28)} ${n2(56 + dy)} ${n2(x0 + 44)} ${n2(47 + dy)}`
	const x = x0 + 11 * j
	return `M${n2(x)} ${n2(42 + dy)} C${n2(x + 1.6)} ${n2(54 + dy)} ${n2(x - 1.2)} ${n2(67 + dy)} ${n2(x + 0.6)} ${n2(80 + dy)}`
}

/** The marks for `count` cooks, oldest first; the last one is the newest. At least one, at most 30. */
export function tallyMarks(count: number): TallyMark[] {
	const n = Math.min(Math.max(Math.floor(count), 1), TALLY_MAX)
	const rows = Math.ceil(n / 10)
	return Array.from({ length: n }, (_, i) => {
		const row = Math.floor(i / 10)
		const group = Math.floor((i % 10) / 5)
		const j = i % 5
		const dy = 46 * (row - (rows - 1) / 2)
		return { d: markPath(23 + group * 58, j, dy), row, group, slash: j === 4 }
	})
}

/** The tag's accessible name. */
export function tallyLabel(count: number): string {
	if (count <= 1) return "Cooked once"
	if (count === 2) return "Cooked twice"
	return `Cooked ${count} times`
}
