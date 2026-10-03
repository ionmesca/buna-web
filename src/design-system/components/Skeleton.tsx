// Loading is a skeleton of the shape that is coming, never a spinner (native
// RecipeGridSkeleton.swift). Muted blocks with one sheen each, moved by `transform` only, static
// under reduced motion, hidden from assistive tech. `SkeletonGate` adds the web's grace: nothing
// for 150 ms, then the skeleton fades in, so fast data never flashes a placeholder.

import { type ReactNode, useEffect, useState } from "react"
import { cn } from "../cn"
import { webDurations } from "../motion"

export interface SkeletonBlockProps {
	className?: string
}

/** One muted block with its sheen. Size and radius come from `className`. */
export function SkeletonBlock({ className }: SkeletonBlockProps) {
	return (
		<span
			aria-hidden="true"
			data-skeleton=""
			className={cn(
				"relative block overflow-hidden rounded-xs bg-muted",
				"after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-ink-on-solid/18 after:to-transparent",
				"motion-reduce:after:hidden",
				className,
			)}
		/>
	)
}

/** Lines of text: one line of type tall, the last one shorter. */
export function SkeletonText({ lines = 2, className }: { lines?: number; className?: string }) {
	return (
		<span aria-hidden="true" className={cn("flex flex-col gap-sm", className)}>
			{Array.from({ length: lines }, (_, i) => (
				<SkeletonBlock
					// biome-ignore lint/suspicious/noArrayIndexKey: placeholder lines have no identity
					key={i}
					className={cn("h-md", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")}
				/>
			))}
		</span>
	)
}

/** A list row: thumbnail, title, subtitle. Same height as a real row. */
export function SkeletonRow({ className }: { className?: string }) {
	return (
		<span
			aria-hidden="true"
			className={cn("flex min-h-(--touch-target) items-center gap-md py-sm", className)}
		>
			<SkeletonBlock className="size-9 shrink-0 rounded-chip" />
			<span className="flex flex-1 flex-col gap-xs">
				<SkeletonBlock className="h-md w-11/20" />
				<SkeletonBlock className="h-2.5 w-7/20" />
			</span>
		</span>
	)
}

/** A recipe card: the 4:3 photo and a two-thirds title bar (native RecipeGridSkeleton). */
export function SkeletonCard({ className }: { className?: string }) {
	return (
		<span aria-hidden="true" className={cn("flex flex-col gap-sm", className)}>
			<SkeletonBlock className="aspect-4/3 w-full rounded-card" />
			<SkeletonBlock className="h-md w-27" />
		</span>
	)
}

/**
 * Shows nothing while `loading` is inside the grace, then `true`. With `immediate` (a retry after
 * a failure) the skeleton shows at once.
 */
export function useSkeletonGrace(loading: boolean, immediate = false): boolean {
	const [late, setLate] = useState(false)
	useEffect(() => {
		setLate(false)
		if (!loading || immediate) return
		const timer = setTimeout(() => setLate(true), webDurations["skeleton-grace"])
		return () => clearTimeout(timer)
	}, [loading, immediate])
	return loading && (immediate || late)
}

export interface SkeletonGateProps {
	loading: boolean
	/** The placeholder shape, shown only once the grace has passed. */
	skeleton: ReactNode
	children: ReactNode
	/** Skip the grace (a retry after a failure). */
	immediate?: boolean
	className?: string
}

const FADE_IN =
	"transition-opacity duration-(--dur-color) ease-out starting:opacity-0 motion-reduce:duration-(--dur-press)"

/**
 * Loading → skeleton → content. Data inside the grace: the content fades in and no skeleton ever
 * shows. Data already there at mount: the content renders at once, with no fade.
 */
export function SkeletonGate({
	loading,
	skeleton,
	children,
	immediate,
	className,
}: SkeletonGateProps) {
	const showSkeleton = useSkeletonGrace(loading, immediate)
	// Whether this gate has ever waited: only then does the content fade in when it lands.
	const [waited, setWaited] = useState(loading)
	if (loading && !waited) setWaited(true)
	return (
		<div aria-busy={loading || undefined} className={className}>
			{/* Distinct keys, so the content mounts a fresh node and its @starting-style fade runs. */}
			{showSkeleton ? (
				<div key="skeleton" className={FADE_IN}>
					{skeleton}
				</div>
			) : loading ? null : waited ? (
				<div key="content" className={FADE_IN}>
					{children}
				</div>
			) : (
				children
			)}
		</div>
	)
}
