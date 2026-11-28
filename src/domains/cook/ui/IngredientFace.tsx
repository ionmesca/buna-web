// An ingredient's face in Cook (native IngredientThumb): its atlas photo when it has one, else
// its aisle's glyph on muted. A photo that fails to load falls back to the glyph, never a hole.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { ImageFrame } from "@/design-system/components/DishPlate"
import { Icon, type IconName } from "@/design-system/icons/Icon"

export function IngredientFace({
	imageUrl,
	icon,
	className,
	glyphSize,
	glyphClassName,
}: {
	imageUrl?: string
	icon: IconName
	/** Size and radius of the face. */
	className: string
	glyphSize?: "xs" | "sm"
	glyphClassName?: string
}) {
	const [failed, setFailed] = useState<string | undefined>()
	const photo = imageUrl && failed !== imageUrl ? imageUrl : undefined
	return (
		<ImageFrame className={cn("grid place-items-center text-label-secondary", className)}>
			{photo ? (
				<img
					src={photo}
					alt=""
					loading="lazy"
					onError={() => setFailed(photo)}
					className="absolute inset-0 size-full object-cover"
				/>
			) : (
				<Icon name={icon} size={glyphSize} className={glyphClassName} />
			)}
		</ImageFrame>
	)
}
