// What a pill of the Library's filter starts with, so that it is found before it is read: the food itself, one
// typical dish of a cuisine, a clock face filled by the time. A tag is the household's own word and has none.
import { FadeImage } from "@/design-system/components/FadeImage"
import { Icon } from "@/design-system/icons/Icon"
import { dishOf } from "../cuisines"
import type { FilterId } from "./filter-groups"

const CutOut = ({ of }: { of: string }) => (
	<FadeImage src={`/art/${of}.webp`} alt="" loading="eager" waiting={null} />
)

/** A clock face filled by its share of an hour: 20 minutes a third, 30 half of it, an hour all of it. */
function Dial({ minutes }: { minutes: number }) {
	const turn = (Math.min(minutes, 60) / 60) * 2 * Math.PI
	const end = `${10 + 5.5 * Math.sin(turn)} ${10 - 5.5 * Math.cos(turn)}`
	return (
		<svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="currentColor">
			<circle cx="10" cy="10" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
			{minutes < 60 ? (
				<path d={`M10 10V4.5A5.5 5.5 0 ${minutes > 30 ? 1 : 0} 1 ${end}Z`} />
			) : (
				<circle cx="10" cy="10" r="5.5" />
			)}
		</svg>
	)
}

/** @returns undefined for a tag. */
export function markOf(id: FilterId) {
	const at = id.indexOf(":")
	const [kind, value] = [id.slice(0, at), id.slice(at + 1)]
	if (kind === "time") return <Dial minutes={value === "long" ? 60 : Number(value)} />
	if (kind === "food") return <CutOut of={`food/${value}`} />
	if (kind !== "cuisine") return undefined
	const dish = dishOf(value)
	return dish ? <CutOut of={`cuisine/${dish}`} /> : <Icon name="globe" size="lg" />
}
