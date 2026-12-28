/** A recipe's pictures as the backend answers them. */
interface RecipePictures {
	imageUrl?: string
	displayUrl?: string
	displaySourceUrl?: string
}

/**
 * The picture to show: the backend's screen-sized copy while it was made from the current photo (a
 * phone photo is often 3000 px and several MB), else the photo itself. Without a photo it is the one
 * the backend drew from the ingredients, which has no source.
 */
export function screenPicture(raw: RecipePictures) {
	const photo = raw.imageUrl || undefined
	const imageUrl = raw.displayUrl && raw.displaySourceUrl === photo ? raw.displayUrl : photo
	return { imageUrl, drawn: !photo && Boolean(imageUrl) }
}
