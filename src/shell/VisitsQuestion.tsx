// "May we count your visit?", on the sign-in page only and only where the host counts visits
// (src/app/visits.ts). The same words, and the same two equal buttons, as on the host's own site. It is its own
// small React tree beside the app, so the app carries nothing of it.
import { createRoot } from "react-dom/client"
import { Button } from "@/design-system/primitives/button"

export interface QuestionProps {
	/** Where the host says what is counted, and where the answer can be changed. */
	about: string
	onAnswer(answer: "yes" | "no"): void
}

export function VisitsQuestion({ about, onAnswer }: QuestionProps) {
	return (
		<section
			aria-label="Counting visits"
			className="fixed inset-x-md bottom-[max(var(--spacing-md),env(safe-area-inset-bottom))] z-20 flex items-center gap-xs rounded-card bg-card py-md pr-md pl-lg shadow-[var(--shadow-hairline),var(--shadow-detached)] desktop:right-auto desktop:bottom-lg desktop:left-lg"
		>
			<p className="mr-xs flex-1 text-subtitle text-label-secondary desktop:mr-md">
				<b className="block text-label-primary">May we count your visit?</b>
				Google Analytics, no ads.{" "}
				<a
					href={about}
					target="_blank"
					rel="noreferrer"
					className="whitespace-nowrap underline underline-offset-2"
				>
					Details
				</a>
			</p>
			<Button className="min-w-13 px-md" onClick={() => onAnswer("no")}>
				No
			</Button>
			<Button className="min-w-13 px-md" onClick={() => onAnswer("yes")}>
				Yes
			</Button>
		</section>
	)
}

/** Puts the question over the page, and answers with a way to take it off unanswered. */
export function askToCount({ about, onAnswer }: QuestionProps): () => void {
	const place = document.createElement("div")
	document.body.append(place)
	const root = createRoot(place)
	const close = () => {
		root.unmount()
		place.remove()
	}
	root.render(
		<VisitsQuestion
			about={about}
			onAnswer={(answer) => {
				close()
				onAnswer(answer)
			}}
		/>,
	)
	return close
}
