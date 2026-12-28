// The import sheet's one line under the field: not a link, files that didn't go up, already in the Library (with the way to
// it), the household changed in another tab, no household to import to (Retry when the lookup
// failed), or the links that didn't go through: refused ones and why, and ones whose answer was
// lost, which may be in, so they point to Imports. Imports used up, or a full library, points to Plan.
import { Button } from "@/design-system/primitives/button"
import { ActionLink, recipeHref } from "./ActionLink"
import type { ImportNotice, RejectedLink } from "./import-submit"

const ALERT = "px-lg text-subtitle text-error-ink"

/** "example.com/recipes/pho": a link as a person reads it. */
const shortLink = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "")

const LINK_ROW = "flex min-w-0 flex-col text-subtitle"

function RejectedLinks({ links }: { links: RejectedLink[] }) {
	if (links.length === 0) return null
	return (
		<>
			<p className="text-subtitle text-error-ink">
				{links.length === 1
					? "Couldn't import 1 link. It's still here."
					: `Couldn't import ${links.length} links. They're still here.`}
			</p>
			<ul className="flex flex-col gap-xs">
				{/* splitIntake hands over each link once, so the link is its own key. */}
				{links.map((link) => (
					<li key={link.url} className={LINK_ROW}>
						<span className="truncate text-label-primary">{shortLink(link.url)}</span>
						<span className="text-label-secondary text-pretty">{link.reason}</span>
					</li>
				))}
			</ul>
		</>
	)
}

/**
 * Links sent whose answer never came back: they may be in, so check before sending again. The way
 * to Imports shows only when no refused link waits in the field, since leaving would drop it.
 */
function UnsureLinks({ links, linkOut }: { links: string[]; linkOut: boolean }) {
	if (links.length === 0) return null
	return (
		<>
			<p className="text-subtitle text-label-primary text-pretty">
				{links.length === 1
					? "Lost connection, so 1 link may have been imported. Check Imports before you try again."
					: `Lost connection, so ${links.length} links may have been imported. Check Imports before you try again.`}
			</p>
			<ul className="flex flex-col gap-xs">
				{links.map((url) => (
					<li key={url} className={LINK_ROW}>
						<span className="truncate text-label-secondary">{shortLink(url)}</span>
					</li>
				))}
			</ul>
			{linkOut ? (
				<ActionLink
					href="/library/imports"
					action="open_imports"
					className="self-start text-subtitle-strong underline"
				>
					Open Imports
				</ActionLink>
			) : null}
		</>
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
				{`You switched to ${notice.to} in another tab, so nothing was imported. Reopen this to import into ${notice.to}.`}
			</p>
		)
	if (notice.kind === "limit")
		return (
			<div role="alert" className="flex flex-col items-start gap-sm px-xs">
				<RejectedLinks links={notice.rejected} />
				<UnsureLinks links={notice.unsure} linkOut={false} />
				<p className="text-subtitle text-label-primary text-pretty">{notice.message}</p>
				<ActionLink
					href={`/settings/plan?limit=${notice.limit}`}
					action="open_settings_section"
					input={{ section: "plan", limit: notice.limit }}
					className="text-subtitle-strong underline"
				>
					Open Settings
				</ActionLink>
			</div>
		)
	if (notice.kind === "unfinished")
		return (
			<div role="alert" className="flex flex-col gap-sm px-lg">
				<RejectedLinks links={notice.rejected} />
				<UnsureLinks links={notice.unsure} linkOut={notice.rejected.length === 0} />
			</div>
		)
	if (notice.kind === "household")
		return (
			<div role="alert" className="flex items-center justify-between gap-sm px-lg">
				<p className="text-subtitle text-error-ink text-pretty">{notice.message}</p>
				{notice.retry ? (
					<Button variant="quiet" size="sm" onClick={notice.retry}>
						Retry
					</Button>
				) : null}
			</div>
		)
	if (notice.kind === "files")
		return (
			<p role="alert" className={`${ALERT} text-pretty`}>
				{notice.message}
			</p>
		)
	return (
		<p role="status" className="flex items-center justify-between gap-sm px-lg text-subtitle">
			Already in your library
			<ActionLink
				href={recipeHref(notice.recipeId)}
				action="open_recipe"
				input={{ recipeId: notice.recipeId }}
				className="text-subtitle-strong underline"
			>
				View recipe
			</ActionLink>
		</p>
	)
}
