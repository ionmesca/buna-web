// A cook's tip, the one way it looks on a recipe's page and in Cook: a bulb on the pale yellow ground.
// Several tips about the same thing share one note.
import type { ReactNode } from "react"
import { cn } from "../cn"
import { Icon } from "../icons/Icon"

export function TipNote({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<div
			className={cn(
				"flex w-full items-start gap-sm rounded-card bg-tip-surface px-lg py-md text-subtitle text-pretty text-label-primary",
				className,
			)}
		>
			<span className="flex h-[1lh] shrink-0 items-center text-warning-ink">
				<Icon name="tip" active size="sm" label="Tip" />
			</span>
			<div className="flex min-w-0 flex-col gap-sm">{children}</div>
		</div>
	)
}
