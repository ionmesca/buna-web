// One thing to buy where a month ran out: a picture of it, what is in it, and what it costs. Every
// offer has the same three parts in the same places, so two of them compare at a glance. The cake
// again: Cloud Plus is the whole pavlova, a pack is a slice of it or a big piece.
import { cn } from "@/design-system/cn"
import type { LimitOption } from "../limits"
import { cakeSrc } from "./plan-cake"

/** The slice is drawn smaller than the big piece: the pictures say which holds more. */
const PICTURE = {
	plus: { file: "plus", size: "size-21" },
	small: { file: "slice", size: "size-17" },
	large: { file: "big", size: "size-21" },
} as const

export function PlanOffer({
	option,
	disabled,
	onChoose,
}: {
	option: LimitOption
	disabled: boolean
	onChoose: () => void
}) {
	const picture = PICTURE[option.kind === "plus" ? "plus" : option.pack]
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={onChoose}
			className="group relative flex w-full items-center gap-md min-h-20 rounded-row border border-transparent bg-muted py-sm pr-lg pl-sm text-left outline-offset-2 transition-[scale,opacity] duration-(--dur-press) ease-out after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:transition-[background-color] after:duration-(--dur-hover) hover:after:bg-fill-hover active:not-disabled:scale-(--press-scale) disabled:opacity-40"
		>
			<span className="grid h-16 w-19 shrink-0 place-items-center">
				<img
					src={cakeSrc(picture.file)}
					alt=""
					draggable={false}
					className={cn("-m-3 max-w-none", picture.size)}
				/>
			</span>
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-row-title text-label-primary">
					<span className="sr-only">{option.kind === "plus" ? "Get " : "Get a pack: "}</span>
					{option.what}
				</span>
				{option.detail ? (
					<span className="text-footnote text-label-secondary text-pretty">{option.detail}</span>
				) : null}
			</span>
			<span className="flex shrink-0 flex-col items-end">
				<span className="tabular text-row-title text-label-primary">{option.price}</span>
				{option.per ? (
					<span className="text-footnote text-label-secondary">{option.per}</span>
				) : null}
			</span>
		</button>
	)
}
