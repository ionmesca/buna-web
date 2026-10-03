// Buna text field: Base UI Input on a card with a hairline. 44 px on touch, 36 px with a mouse.
// Focus keeps the global ring and adds an inner line; invalid fields draw it in error.
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn, type WithClassName } from "../cn"

/** Shared by Input and Textarea. */
export const FIELD = [
	"w-full min-w-0 rounded-row bg-card px-md text-body text-label-primary shadow-hairline",
	"placeholder:text-placeholder transition-[box-shadow] duration-(--dur-hover) ease-out",
	"focus-visible:shadow-[inset_0_0_0_1.5px_var(--color-label-secondary)] focus-visible:duration-0",
	"aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-status-error)]",
	"disabled:cursor-not-allowed disabled:opacity-40",
].join(" ")

function Input({ className, type = "text", ...props }: WithClassName<InputPrimitive.Props>) {
	return (
		<InputPrimitive
			type={type}
			data-slot="input"
			className={cn(FIELD, "h-(--touch-target) pointer-fine:h-9", className)}
			{...props}
		/>
	)
}

export { Input }
