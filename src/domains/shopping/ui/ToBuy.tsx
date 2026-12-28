// "4 to buy" for one recipe, with the first few of them pictured: the way to the shopping list from the
// evening it is for. Nothing when everything is there.
import type { MouseEvent } from "react"
import { useToBuy } from "../to-buy"

const PICTURED = 3
const LIST = "/shopping"

export interface ToBuyProps {
	recipeId: string
	title: string
	/** A plain click; a new tab and a copied link keep the address. */
	navigate(to: string): void
}

export function ToBuy({ recipeId, title, navigate }: ToBuyProps) {
	const lines = useToBuy(recipeId, title)
	if (!lines.length) return null
	const pictured = lines.filter((line) => line.imageUrl).slice(0, PICTURED)
	const onClick = (event: MouseEvent) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return
		event.preventDefault()
		navigate(LIST)
	}
	return (
		<a
			href={LIST}
			onClick={onClick}
			className="press-scale hover-wash relative flex h-9 items-center gap-1.5 rounded-capsule bg-muted px-md text-subtitle-strong text-label-secondary desktop:h-8"
		>
			{pictured.length ? (
				<span className="-ml-xs flex -space-x-1.5">
					{pictured.map((line) => (
						<img key={line.id} src={line.imageUrl} alt="" className="size-6.5 object-contain" />
					))}
				</span>
			) : null}
			<span className="tabular">{lines.length} to buy</span>
		</a>
	)
}
