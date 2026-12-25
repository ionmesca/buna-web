// The one note an import leaves on the recipe it saved (native ImportNoticeCard, RecipeReadView.swift):
// what Buna did beyond reading the source, with Archive a tap away (owner ruling 2026-11-11). The
// recipe reads as a normal, complete import; this is the only sign, and closing it is for good.
// Advisory weight: a quiet muted card, a tasting spoon (taste before you serve), ordinary-ink actions
// (nothing here commits, so no green). Edit opens the recipe editor, as the ⋯ menu's row does.
import { useState } from "react"
import { useRunner } from "@/actions"
import type { ImportNotice as Kind } from "@/backend/schemas/recipe-model"
import { ConfirmDialog } from "@/design-system/components/ConfirmDialog"
import { StillLife } from "@/design-system/components/StillLife"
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

const PRESS =
	"cursor-pointer transition-[scale,opacity] duration-(--dur-press) ease-out active:scale-(--press-scale) active:opacity-(--press-opacity)"

export interface ImportNoticeCardProps {
	notice: Kind
	/** Opens the recipe editor; absent hides the action (an archived recipe, no editor). */
	onEdit?: () => void
	/** Opens the archive confirm; absent hides the action (an archived recipe, no archive action). */
	onArchive?: () => void
	onDismiss: () => void
}

/** The card itself, drawn from props (stories and tests render it bare). */
const ACTION = `${PRESS} -mx-xs rounded-chip px-xs py-xs text-subtitle-strong text-action-ordinary outline-offset-2 pointer-coarse:min-h-(--touch-target)`

export function ImportNoticeCard({ notice, onEdit, onArchive, onDismiss }: ImportNoticeCardProps) {
	return (
		<section
			aria-label="Import note"
			data-testid="import-notice"
			className="flex flex-col gap-xs rounded-row bg-muted py-xs pr-xs pl-md"
		>
			<div className="flex items-start gap-md">
				<StillLife
					name="tastingSpoon"
					fallback={<Icon name="attention" size="sm" className="text-warning-ink" />}
					className="mt-xs w-16 shrink-0"
				/>
				<p className="min-w-0 flex-1 py-sm text-subtitle text-label-primary">{MESSAGES[notice]}</p>
				<button
					type="button"
					onClick={onDismiss}
					aria-label="Close note"
					className={`${PRESS} inline-grid size-(--touch-target) shrink-0 place-items-center rounded-full text-label-secondary [@media(hover:hover)]:hover:bg-fill-hover`}
				>
					<Icon name="close" size="xs" />
				</button>
			</div>
			{onEdit || onArchive ? (
				<div className="flex gap-lg pb-xs pl-[calc(--spacing(16)+var(--spacing-md))]">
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
