// The words under a Library card and beside a Library row (native RecipeCard, ImportCard and
// ImportsPageView): one title size and one line under it, so recipes and imports read as one set.
import { Fragment } from "react"

/** "blog.example/recipes/slow-roast" may break after a slash, before it breaks inside a word. */
export function Title({ children }: { children: string }) {
	if (!children.includes("/")) return children
	return children.split("/").map((part, index) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one fixed line of text.
		<Fragment key={index}>
			{index > 0 ? (
				<>
					/<wbr />
				</>
			) : null}
			{part}
		</Fragment>
	))
}

export function CardText({ title, line }: { title: string; line: string }) {
	return (
		<span className="flex min-w-0 flex-col gap-px px-0.5">
			<span className="line-clamp-2 text-row-title text-label-primary [overflow-wrap:anywhere]">
				<Title>{title}</Title>
			</span>
			{line ? <span className="truncate text-subtitle text-label-secondary">{line}</span> : null}
		</span>
	)
}
