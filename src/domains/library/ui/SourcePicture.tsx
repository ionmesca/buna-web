// The picture of an import (native ImportCard and ImportsPageView): the photo it found, or the glyph
// of where it came from while there is none, while it loads and when it fails. Never an empty frame.
// The Library's card says more: a still life for its state in place of the glyph, and where it came
// from as a small mark in the corner, over that or the photo.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { FadeImage, ImageFrame } from "@/design-system/components/FadeImage"
import { PoppedPhoto } from "@/design-system/components/PoppedPhoto"
import { StillLife, type StillLifeName } from "@/design-system/components/StillLife"
import { Icon, type IconName } from "@/design-system/icons/Icon"
import type { ImportRow } from "../rules"
import type { ImportJob } from "../types"

type Source = Pick<ImportJob, "platform" | "intake" | "url" | "imageUrl">

/** The glyph for where it came from (native PlatformGlyph). */
function sourceGlyph(job: Source): IconName {
	if (job.platform === "instagram") return "instagram"
	if (job.platform === "youtube") return "youtube"
	if (job.platform === "tiktok") return "video"
	if (job.intake === "attachment") return "camera"
	if (job.intake === "text" || !job.url) return "note"
	return "globe"
}

export interface SourcePictureProps {
	job: Source
	/** Stands in for the glyph while there is no photo. */
	stillLife?: StillLifeName
	/** Whether an import's kernel trembles (StillLife). */
	working?: boolean
	/** It is coming in, or came in: its first photo may pop out of the kernel. One that failed doesn't. */
	comesIn?: boolean
	/** Keep where it came from in the corner once a picture has taken the glyph's place. */
	marked?: boolean
	/** A row's: the kernel fills it, and only a photo keeps the mark. */
	small?: boolean
	/** Its photo is fetched at once (Thumb). */
	soon?: boolean
	/** Size, radius and the glyph's own size. */
	className?: string
}

/** What stands there while there is no photo, by how the import stands: a kernel in the pan while Buna reads
 *  it, a burnt one when that failed. */
export const stateOf = ({ kind }: ImportRow): Omit<SourcePictureProps, "job"> => {
	const working = kind === "pulling" || kind === "retrying"
	const coming = working || kind === "waiting"
	return {
		stillLife: coming ? "heatingKernel" : kind === "failed" ? "dudKernel" : undefined,
		working,
		comesIn: coming || kind === "ready" || kind === "saved",
	}
}

export function SourcePicture({
	job,
	stillLife,
	working,
	comesIn,
	marked,
	small,
	soon,
	className,
}: SourcePictureProps) {
	const [failed, setFailed] = useState<string>()
	const photo = job.imageUrl && job.imageUrl !== failed ? job.imageUrl : undefined
	// The first photo to come in while someone watches its kernel pops out of it; a later one, or one
	// that was there already, is only a photo.
	const [pops, setPops] = useState<"never" | "next" | { photo: string }>("never")
	if (pops === "never" && !photo && stillLife === "heatingKernel") setPops("next")
	if (pops === "next" && photo) setPops(comesIn ? { photo } : "never")
	const glyph = <Icon name={sourceGlyph(job)} />
	const ground = "absolute inset-0 grid place-items-center bg-surface text-label-secondary"
	return (
		<ImageFrame className={cn("relative shrink-0", className)}>
			{photo && typeof pops === "object" && pops.photo === photo ? (
				<PoppedPhoto src={photo} alt="" heating={working} onError={() => setFailed(photo)} />
			) : photo ? (
				<FadeImage
					key={photo}
					src={photo}
					alt=""
					loading={soon ? "eager" : "lazy"}
					waiting={marked ? undefined : <span className={ground}>{glyph}</span>}
					onError={() => setFailed(photo)}
				/>
			) : (
				<span className={ground}>
					{stillLife ? (
						<span
							className={small ? "absolute top-1/2 left-1/2 w-[170%] -translate-1/2" : "contents"}
						>
							<StillLife name={stillLife} working={working} className="w-full" />
						</span>
					) : (
						glyph
					)}
				</span>
			)}
			{marked && (photo || (stillLife && !small)) ? (
				<span
					className={cn(
						"absolute grid place-items-center rounded-full bg-card text-action-quiet shadow-hairline",
						small ? "bottom-xs left-xs size-5 text-[calc(12px/1.3)]" : "bottom-sm left-sm size-7",
					)}
				>
					<Icon name={sourceGlyph(job)} size={small ? undefined : "sm"} />
				</span>
			) : null}
		</ImageFrame>
	)
}
