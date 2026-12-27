// The tick in the b's belly: done. It draws itself once, in the stroke colour around it.
import { BUNA_BELLY } from "../art/buna-mark.art"

const { cx, cy } = BUNA_BELLY

export function BunaTick() {
	return (
		<path
			d={`M${cx - 25} ${cy + 3}L${cx - 7} ${cy + 21}L${cx + 27} ${cy - 19}`}
			pathLength={100}
			fill="none"
			strokeWidth={17}
			strokeLinecap="round"
			strokeLinejoin="round"
			className="buna-tick"
		/>
	)
}
