// Buna multi-line field: the Input's card and hairline, growing with its content.
import type * as React from "react"
import { cn } from "../cn"
import { FIELD } from "./input"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
	return (
		<textarea
			data-slot="textarea"
			className={cn(FIELD, "field-sizing-content min-h-24 resize-none py-sm", className)}
			{...props}
		/>
	)
}

export { Textarea }
