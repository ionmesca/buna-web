// Somebody's name to type, in the two sheets about one person, and how a sheet keeps what was typed.
import { useEffect, useRef } from "react"
import { Input } from "@/design-system/primitives/input"

export function NameField({
	value,
	invalid,
	onChange,
	onDone,
}: {
	value: string
	/** Somebody else here goes by it. */
	invalid?: boolean
	onChange: (name: string) => void
	onDone: () => void
}) {
	return (
		<Input
			aria-label="Name"
			aria-invalid={invalid || undefined}
			value={value}
			maxLength={30}
			autoComplete="off"
			enterKeyHint="done"
			onChange={(event) => onChange(event.target.value)}
			onKeyDown={(event) => {
				if (event.key !== "Enter" || event.nativeEvent.isComposing) return
				// Closed, the person who was tapped has the focus: this Enter is not for them.
				event.preventDefault()
				onDone()
			}}
		/>
	)
}

/** Runs the last `save` once the sheet is gone, also when the page under it went first. */
export function useOnLeaving(save: () => void) {
	const latest = useRef(save)
	useEffect(() => {
		latest.current = save
	})
	useEffect(() => () => latest.current(), [])
}
