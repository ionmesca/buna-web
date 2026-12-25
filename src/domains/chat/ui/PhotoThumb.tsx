// The one photo on a person's turn (native AgentUserAttachmentThumbnail). Transcript evidence, not
// a recipe photo: a saved one loads through the private route with the bearer, is never cached,
// and lives only while this view shows it (its object URL goes when the view does). Muted ground
// while it loads, never a spinner; a broken-photo glyph when it can't be shown.
import { useEffect, useState } from "react"
import { useBackend } from "@/backend"
import { FadeImage, ImageFrame } from "@/design-system/components/DishPlate"
import { Icon } from "@/design-system/icons/Icon"
import { photoLabel, type TurnPhoto } from "../photo"

type Shown = { state: "loading" } | { state: "shown"; url: string } | { state: "broken" }

function useSavedPhoto(photo: TurnPhoto): Shown {
	const { chat } = useBackend()
	const [shown, setShown] = useState<Shown>(() =>
		photo.kind === "local" ? { state: "shown", url: photo.url } : { state: "loading" },
	)
	const path = photo.kind === "saved" ? photo.path : undefined
	// biome-ignore lint/correctness/useExhaustiveDependencies: one load per saved photo, by its path
	useEffect(() => {
		if (photo.kind === "local") {
			setShown({ state: "shown", url: photo.url })
			return
		}
		const abort = new AbortController()
		let url: string | undefined
		setShown({ state: "loading" })
		const load = chat.photos?.load(
			{ previewPath: photo.path, contentType: photo.contentType, byteSize: photo.byteSize },
			abort.signal,
		)
		void Promise.resolve(load ?? null).then((blob) => {
			if (abort.signal.aborted) return
			if (!blob) return setShown({ state: "broken" })
			url = URL.createObjectURL(blob)
			setShown({ state: "shown", url })
		})
		return () => {
			abort.abort()
			if (url) URL.revokeObjectURL(url)
		}
	}, [chat, path, photo.kind === "local" ? photo.url : undefined])
	return shown
}

export function PhotoThumb({ photo }: { photo: TurnPhoto }) {
	const shown = useSavedPhoto(photo)
	const label = photoLabel(photo.name, shown.state)
	return (
		<ImageFrame className="aspect-[156/112] w-full min-w-[156px] rounded-chip">
			{shown.state === "shown" ? (
				<FadeImage key={shown.url} src={shown.url} alt={label} />
			) : (
				<div role="img" aria-label={label} className="grid size-full place-items-center">
					{shown.state === "broken" ? (
						<Icon name="imageBroken" size="md" className="text-label-secondary" />
					) : null}
				</div>
			)}
		</ImageFrame>
	)
}
