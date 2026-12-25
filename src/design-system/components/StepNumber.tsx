// A step's number chip, on the Read page and in the editors. The step says its own number to a
// screen reader.
import { cn } from "../cn"

export function StepNumber({ children, className }: { children: number; className?: string }) {
	return (
		<span
			aria-hidden
			className={cn(
				"grid min-h-[25px] min-w-[25px] place-items-center rounded-full bg-muted text-[11px] font-bold text-label-secondary tabular",
				className,
			)}
		>
			{children}
		</span>
	)
}
