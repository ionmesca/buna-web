// Buna text field: UI SDK Input on a card with a hairline. 44 px on touch, 36 px with a mouse.
// Focus is one quiet inner line, not the global ring as well (two rings read as a heavy double
// border, POL F7/F88); buttons and rows keep the ring. Invalid fields draw the line in error,
// thicker while focused.
import { Input as InputPrimitive } from "@ui-sdk/react/input"
import type { ComponentProps } from "react"
import { cn, type WithClassName } from "../cn"

/** Shared by Input and Textarea. */
export const FIELD = [
	"w-full min-w-0 rounded-row bg-card px-md text-body text-label-primary shadow-hairline",
	"placeholder:text-placeholder transition-[box-shadow] duration-(--dur-hover) ease-out",
	"focus-visible:outline-hidden focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] focus-visible:duration-0",
	"aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
	// Focused and invalid: the error line thickens, so focus still shows on a red field.
	"aria-invalid:focus-visible:shadow-[inset_0_0_0_2.5px_var(--color-status-error)]",
	"disabled:cursor-not-allowed disabled:opacity-40",
].join(" ")

function Input({
	className,
	type = "text",
	...props
}: WithClassName<ComponentProps<typeof InputPrimitive>>) {
	return (
		<InputPrimitive
			type={type}
			className={cn(FIELD, "h-(--touch-target) pointer-fine:h-9", className)}
			{...props}
		/>
	)
}

export { Input }
