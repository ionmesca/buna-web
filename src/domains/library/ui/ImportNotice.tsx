// The import sheet's one line under the field: not a link, already in the Library (with the way to
// it), the household changed in another tab, no household to import to (Retry when the lookup
// failed), or the links that didn't import and why.
import { Button } from "@/design-system/primitives/button"
import { ActionLink, recipeHref } from "./ActionLink"
import type { ImportNotice, RejectedLink } from "./import-submit"

const ALERT = "px-xs text-subtitle text-error-ink"

/** "example.com/recipes/pho": a link as a person reads it. */
const shortLink = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "")

function RejectedLinks({ links }: { links: RejectedLink[] }) {
	const one = links.length === 1
	return (
		<div role="alert" className="flex flex-col gap-sm px-xs">
			<p className="text-subtitle text-error-ink">
				{one
					? "1 link wasn't imported. It's still here to try again."
					: `${links.length} links weren't imported. They're still here to try again.`}
			</p>
			<ul className="flex flex-col gap-xs">
				{/* splitIntake hands over each link once, so the link is its own key. */}
				{links.map((link) => (
					<li key={link.url} className="flex min-w-0 flex-col text-subtitle">
						<span className="truncate text-label-primary">{shortLink(link.url)}</span>
						<span className="text-label-secondary text-pretty">{link.reason}</span>
					</li>
				))}
			</ul>
		</div>
	)
}

export function ImportNoticeLine({ notice }: { notice: ImportNotice | null }) {
	if (!notice) return null
	if (notice.kind === "invalid")
		return (
			<p role="alert" className={ALERT}>
				That doesn't look like a link. Paste a recipe URL.
			</p>
		)
	if (notice.kind === "moved")
		return (
			<p role="alert" className={`${ALERT} text-pretty`}>
				{`You switched to ${notice.to} in another tab, so nothing was imported. Close this and open it again to import into ${notice.to}.`}
			</p>
		)
	if (notice.kind === "rejected") return <RejectedLinks links={notice.links} />
	if (notice.kind === "household")
		return (
			<div role="alert" className="flex items-center justify-between gap-sm px-xs">
				<p className="text-subtitle text-error-ink text-pretty">{notice.message}</p>
				{notice.retry ? (
					<Button variant="quiet" size="sm" onClick={notice.retry}>
						Retry
					</Button>
				) : null}
			</div>
		)
	return (
		<p role="status" className="flex items-center justify-between gap-sm px-xs text-subtitle">
			Already in your Library.
			<ActionLink
				href={recipeHref(notice.recipeId)}
				action="open_recipe"
				input={{ recipeId: notice.recipeId }}
				className="text-subtitle-strong underline"
			>
				See recipe
			</ActionLink>
		</p>
	)
}
