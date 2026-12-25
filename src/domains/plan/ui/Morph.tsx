// One place whose content changes while the person looks at it (native's `.animation(.snappy, value:)`
// on a sheet's state): the old fades out where it stood, the new fades in, and the box grows or
// shrinks from the height it has right now, so a second change mid-way turns it round without a jump.
// At rest the height is the content's own. Reduced motion keeps the fade and drops the resize.
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { durations, prefersReducedMotion, settleMs } from "@/design-system/motion"

const PACE = { selection: "snappy-selection", expand: "snappy-expand" } as const

interface Layer {
	id: string
	node: ReactNode
}

/** The box follows its content from the height it shows, and focus follows the change. */
function useResize(id: string, pace: keyof typeof PACE) {
	const box = useRef<HTMLDivElement>(null)
	const current = useRef<HTMLDivElement>(null)
	const height = useRef(0)
	const shown = useRef(id)

	// The height on screen, frame by frame, so a change always starts from what the person sees.
	useLayoutEffect(() => {
		const node = box.current
		if (!node) return
		height.current = node.offsetHeight
		const observer = new ResizeObserver(() => {
			height.current = node.offsetHeight
		})
		observer.observe(node)
		return () => observer.disconnect()
	}, [])

	useLayoutEffect(() => {
		const node = box.current
		if (!node || shown.current === id) return
		shown.current = id
		// The pressed control is leaving: the keyboard and the screen reader go on in what replaced it.
		if (node.contains(document.activeElement) && !current.current?.contains(document.activeElement))
			current.current?.focus({ preventScroll: true })
		if (prefersReducedMotion()) return
		for (const running of node.getAnimations()) running.cancel()
		node.animate(
			[
				{ height: `${height.current}px`, overflow: "clip" },
				{ height: `${node.offsetHeight}px`, overflow: "clip" },
			],
			{
				duration: settleMs(PACE[pace]),
				easing: getComputedStyle(node).getPropertyValue("--ease-snappy") || "ease-out",
			},
		)
	}, [id, pace])
	return { box, current }
}

export function Morph({
	id,
	pace = "selection",
	children,
}: {
	/** What is showing: a new id is a change; the same id updates in place. */
	id: string
	/** selection: .3, a sheet's state. expand: .22, options opening under their control. */
	pace?: keyof typeof PACE
	children: ReactNode
}) {
	const [now, setNow] = useState<Layer>({ id, node: children })
	const [leaving, setLeaving] = useState<Layer | null>(null)
	if (now.id !== id) setLeaving(now)
	if (now.id !== id || now.node !== children) setNow({ id, node: children })

	const { box, current } = useResize(id, pace)

	useEffect(() => {
		if (!leaving) return
		const timer = setTimeout(() => setLeaving(null), durations.press)
		return () => clearTimeout(timer)
	}, [leaving])

	// Always in the same order: a node React moves would start its fade again.
	const layers =
		leaving && leaving.id !== now.id
			? [leaving, now].sort((a, b) => a.id.localeCompare(b.id))
			: [now]
	return (
		// A little wider than its content, so the clip of a resize spares hairlines and focus rings.
		<div ref={box} className="relative -mx-xs shrink-0 px-xs">
			{layers.map((layer) => {
				const gone = layer !== now
				return (
					<div
						key={layer.id}
						ref={gone ? undefined : current}
						tabIndex={-1}
						inert={gone}
						className={cn(
							"outline-none transition-opacity ease-out starting:opacity-0",
							gone
								? "pointer-events-none absolute inset-x-xs top-0 opacity-0 duration-(--dur-press)"
								: "duration-(--dur-color)",
						)}
					>
						{layer.node}
					</div>
				)
			})}
		</div>
	)
}
