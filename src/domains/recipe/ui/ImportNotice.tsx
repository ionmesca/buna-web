// The one note an import leaves on the recipe it saved (native ImportNoticeCard, RecipeReadView.swift):
// what Buna did beyond reading the source, with Archive a tap away (owner ruling 2026-11-11). The
// recipe reads as a normal, complete import; this is the only sign, and closing it is for good.
// Advisory weight: a quiet muted card, a small photo of a tasting spoon, ordinary-ink actions
// (nothing here commits, so no green). Edit opens the recipe editor, as the ⋯ menu's row does.
import { useState } from "react"
import { useRunner } from "@/actions"
import type { ImportNotice as Kind } from "@/backend/schemas/recipe-model"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { IconButton } from "@/design-system/components/IconButton"
import { Icon } from "@/design-system/icons/Icon"
import { HoldOpen } from "@/design-system/presence"
import { ARCHIVE_CONFIRM } from "../menu"

const MESSAGES: Record<Kind, string> = {
	steps_written: "Buna wrote the steps. The post only listed the ingredients.",
	method_missing: "The post had no method, so this recipe has ingredients only.",
	amounts_estimated: "Buna estimated the amounts the post left out. They're marked “about”.",
	steps_and_amounts_written:
		"Buna wrote the steps and estimated the amounts. The post only named the ingredients.",
}

export interface ImportNoticeCardProps {
	notice: Kind
	/** Opens the recipe editor; absent hides the action (an archived recipe, no editor). */
	onEdit?: () => void
	/** Opens the archive confirm; absent hides the action (an archived recipe, no archive action). */
	onArchive?: () => void
	onDismiss: () => void
}

// Under a finger each action answers for 44 px without taking the room.
const ACTION =
	"press-scale hover-wash relative -m-xs rounded-chip p-xs text-subtitle-strong text-action-ordinary outline-offset-2 pointer-coarse:after:absolute pointer-coarse:after:-inset-x-xs pointer-coarse:after:-inset-y-sm"

/** Taste before you serve: a small photo, its corners concentric with the card's. */
function TastingSpoon() {
	const [failed, setFailed] = useState(false)
	return (
		<div aria-hidden>
			<ImageFrame className="grid size-20 place-items-center rounded-row">
				{failed ? (
					<Icon name="attention" size="sm" className="text-warning-ink" />
				) : (
					<FadeImage
						src="/art/photos/tasting-spoon.webp"
						alt=""
						pale
						onError={() => setFailed(true)}
					/>
				)}
			</ImageFrame>
		</div>
	)
}

/** The card itself, drawn from props (stories and tests render it bare). */
export function ImportNoticeCard({ notice, onEdit, onArchive, onDismiss }: ImportNoticeCardProps) {
	return (
		<section
			aria-label="Import note"
			data-testid="import-notice"
			className="relative flex items-start gap-md rounded-[calc(var(--radius-row)+var(--spacing-sm))] bg-muted p-sm"
		>
			<TastingSpoon />
			<div className="flex min-w-0 flex-1 flex-col gap-sm py-xs pr-xxl">
				<p className="text-pretty text-subtitle text-label-primary">{MESSAGES[notice]}</p>
				{onEdit || onArchive ? (
					<div className="flex gap-lg">
						{onEdit ? (
							<button type="button" onClick={onEdit} className={ACTION}>
								Edit
							</button>
						) : null}
						{onArchive ? (
							<button type="button" onClick={onArchive} className={ACTION}>
								Archive
							</button>
						) : null}
					</div>
				) : null}
			</div>
			{/* Centred on the first line, its room for a finger over the card's padding. */}
			<IconButton
				icon="close"
				size="adaptive"
				glyph="xs"
				aria-label="Close note"
				onClick={onDismiss}
				className="absolute top-0 right-0 text-label-secondary pointer-fine:top-[6px] pointer-fine:right-[6px]"
			/>
		</section>
	)
}

export interface ImportNoticeProps {
	recipeId: string
	notice: Kind
	archived: boolean
	/** The page is gone after Archive: go back. */
	onLeave?: () => void
}

/** The Read page's note, wired: Edit opens the editor, close runs `dismiss_import_notice`, Archive
 *  asks, then archives. */
export function ImportNotice({ recipeId, notice, archived, onLeave }: ImportNoticeProps) {
	const runner = useRunner()
	const [asking, setAsking] = useState(false)
	const has = (name: string) => !archived && runner.registry.get(name) !== undefined
	const canArchive = has("delete_recipe")
	const edit = () => void runner.run("edit_recipe", { recipeId }, { source: "pointer" })
	const archive = async () => {
		const result = await runner.run("delete_recipe", { id: recipeId }, { source: "pointer" })
		if (result.ok) onLeave?.()
	}
	return (
		<>
			<ImportNoticeCard
				notice={notice}
				onEdit={has("edit_recipe") ? edit : undefined}
				onArchive={canArchive ? () => setAsking(true) : undefined}
				onDismiss={() =>
					void runner.run("dismiss_import_notice", { recipeId }, { source: "pointer" })
				}
			/>
			<HoldOpen value={asking}>
				{() => (
					<ConfirmDialog
						open
						onOpenChange={(open) => !open && setAsking(false)}
						title={ARCHIVE_CONFIRM.title}
						description={ARCHIVE_CONFIRM.message}
						confirmLabel={ARCHIVE_CONFIRM.confirmLabel}
						tone={ARCHIVE_CONFIRM.tone}
						onConfirm={() => void archive()}
					/>
				)}
			</HoldOpen>
		</>
	)
}
