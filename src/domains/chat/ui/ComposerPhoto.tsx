// The composer's photo (native VoiceModeAskPill's + and VoiceModeBar's staging): the + inside the
// capsule offers the two doors native has (Ask about a photo, Add a recipe), the strip above the
// capsule shows the one staged photo with its ✕, and one line under it says what happened to the
// file just offered. The "+" sheet's field has a photo glyph instead, which stages the photo here
// and opens Ask, where the question is asked. The file picker is the browser's: on a phone it
// offers the camera and the photo library itself.
import { type ReactNode, useCallback, useEffect, useRef, useSyncExternalStore } from "react"
import { useRunner } from "@/actions"
import { cn } from "@/design-system/cn"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { AttachmentStrip } from "@/design-system/components/AttachmentStrip"
import { IconButton } from "@/design-system/components/IconButton"
import { STAGING_COPY } from "../photo"
import { sharedPhotoTray, type TraySnapshot } from "../photo-tray"
import { captureChatScope } from "../status"
import { stagePhoto } from "./stage-photo"

export function usePhotoTray(): TraySnapshot {
	const tray = sharedPhotoTray()
	return useSyncExternalStore(tray.subscribe, tray.read, tray.read)
}

/** The hidden file field, and the act that opens it (only ever from a person's own press). */
export function usePhotoPicker(onChosen?: () => void): { field: ReactNode; pick(): void } {
	const input = useRef<HTMLInputElement>(null)
	const pick = useCallback(() => input.current?.click(), [])
	const take = async (file: File) => {
		const tray = sharedPhotoTray()
		const stillHere = captureChatScope()
		const staged = await stagePhoto(file)
		if (!stillHere()) {
			if (typeof staged !== "string") URL.revokeObjectURL(staged.preview)
			return
		}
		if (typeof staged === "string") tray.note(STAGING_COPY[staged])
		else tray.stage(staged)
		onChosen?.()
	}
	const field = (
		<input
			ref={input}
			type="file"
			accept="image/*"
			hidden
			tabIndex={-1}
			onChange={(event) => {
				const file = event.target.files?.[0]
				event.target.value = ""
				if (file) void take(file)
			}}
		/>
	)
	return { field, pick }
}

/** The capsule's +: Ask about a photo, or Add a recipe (the Library's). */
export function AttachMenu({ pick, disabled }: { pick(): void; disabled?: boolean }) {
	const runner = useRunner()
	const mouse = useRef(false)
	return (
		<AdaptiveMenu
			label="Attach"
			side="top"
			sections={[
				{
					rows: [
						{ label: "Ask about a photo", icon: "image", onSelect: pick },
						{
							label: "Add a recipe",
							icon: "importRecipe",
							onSelect: () => void runner.run("open_import", {}, { source: "pointer" }),
						},
					],
				},
			]}
			trigger={
				<IconButton
					icon="add"
					aria-label="Attach"
					data-attach=""
					register="chrome"
					disabled={disabled}
					// A field that loses focus moves the phone's capsule, and the + out from under a mouse
					// before it comes up. So the field keeps it; a finger's press still puts the keyboard away.
					onPointerDown={(event) => {
						mouse.current = event.pointerType === "mouse"
					}}
					onMouseDown={(event) => mouse.current && event.preventDefault()}
				/>
			}
		/>
	)
}

/** How many staged-photo strips are on the page now. */
let strips = 0

/**
 * Ask about a photo was asked for (a + tile, the palette): the picker opens if the browser still
 * counts the press, and the strip offers it either way until a photo is chosen or Chat closes.
 */
function useArmed(armed: boolean, pick: () => void) {
	const picked = useRef(false)
	useEffect(() => {
		if (!armed) {
			picked.current = false
			return
		}
		const activation = (navigator as { userActivation?: { isActive: boolean } }).userActivation
		if (!activation?.isActive || picked.current) return
		picked.current = true
		pick()
	}, [armed, pick])
	useEffect(() => {
		strips += 1
		return () => {
			strips -= 1
			// Checked a moment later, so a strip that replaces another (the room taking over from
			// the panel, a remount) keeps the door; with none left, Chat has closed.
			setTimeout(() => {
				if (strips === 0) sharedPhotoTray().arm(false)
			}, 0)
		}
	}, [])
}

/** The staged photo above the capsule, and the one line said about it. */
export function StagedPhoto({ tray, pick }: { tray: TraySnapshot; pick(): void }) {
	useArmed(tray.armed, pick)
	const photo = tray.photo
	// The line is always here, so a refusal is announced the moment it is written.
	return (
		<div className={cn("flex flex-col", (photo || tray.armed || tray.note) && "pb-xs")}>
			{photo || tray.armed ? (
				<AttachmentStrip
					items={photo ? [{ id: photo.id, src: photo.preview }] : []}
					onRemove={() => sharedPhotoTray().remove()}
					{...(photo ? {} : { add: { label: "Choose a photo", onAdd: pick } })}
				/>
			) : null}
			<p role="status" className={cn("px-1.5 text-caption text-error-ink", tray.note && "pt-xs")}>
				{tray.note}
			</p>
		</div>
	)
}

/** The "+" sheet field's photo glyph: stages a photo for Chat, then `onChosen` opens Ask. In Cook it is a
 *  camera: what it is asked about is in the pan. */
export function PhotoGlyph({ pick, icon = "image" }: { pick(): void; icon?: "image" | "camera" }) {
	return (
		<IconButton
			icon={icon}
			aria-label="Ask about a photo"
			data-attach=""
			register="chrome"
			onClick={pick}
		/>
	)
}
