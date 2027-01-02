// Text from elsewhere (a recipe's step, its tip) with the web addresses in it as links by the site's name. They
// open beside the app, and a press on one is for nothing it stands in: in Cook the whole step can be tapped.
import { linksIn } from "@/lib/links"

export function LinkedText({ children }: { children: string }) {
	let at = 0
	return linksIn(children).map((part) => {
		const key = at
		at += "href" in part ? part.href.length : part.text.length
		if (!("href" in part)) return part.text
		return (
			<a
				key={key}
				href={part.href}
				target="_blank"
				rel="noopener noreferrer"
				onClick={(event) => event.stopPropagation()}
				// The air above and below makes it taller for a finger, and moves no line.
				className="rounded-xs py-2 underline decoration-(--color-label-secondary) underline-offset-2 hover:decoration-current"
			>
				{part.site}
			</a>
		)
	})
}
