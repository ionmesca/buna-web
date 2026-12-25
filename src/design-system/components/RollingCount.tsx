// A count that changes under the eye (native's `.contentTransition(.numericText())` in the 0.3 s
// snappy spring): only the digits that differ roll, up for more and down for less. The first paint
// never does. The digit on its way out is drawn by CSS (styles/recipes.css `.roll`), so the text on
// the page is always the count as it is. Each digit is its own box: put the words a screen reader
// should hear on the control around it, as the places that count already do.
import { useState } from "react"
import { cn } from "../cn"

export interface RollingCountProps {
	value: number
	className?: string
}

export function RollingCount({ value, className }: RollingCountProps) {
	const [count, setCount] = useState({ is: value, was: value })
	if (count.is !== value) setCount({ is: value, was: count.is })
	const is = String(value)
	const was = String(count.was).padStart(is.length, " ").slice(-is.length)
	return (
		<span
			className={cn("tabular inline-flex", className)}
			data-roll={value < count.was ? "down" : "up"}
		>
			{Array.from(is, (digit, index) => {
				const old = was[index] ?? " "
				// Places count from the units, so 9 → 10 is a new units digit and a new ten.
				const place = is.length - index
				if (old === digit) return <span key={place}>{digit}</span>
				return (
					<span key={`${place}:${old}:${digit}`} className="roll" data-was={old}>
						<span>{digit}</span>
					</span>
				)
			})}
		</span>
	)
}
