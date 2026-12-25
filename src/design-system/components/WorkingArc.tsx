// The one in-flight arc (native ImportSpinnerArc): something is being worked on, for a mark or a tile
// too small for a picture. It takes the text colour around it, and stands still under reduced motion.
import { cn } from "../cn"

export function WorkingArc({ className }: { className?: string }) {
	return (
		<span
			aria-hidden
			className={cn(
				"inline-block size-3 shrink-0 rounded-full border-[1.5px] border-current border-t-transparent",
				"animate-spin motion-reduce:animate-none",
				className,
			)}
		/>
	)
}
