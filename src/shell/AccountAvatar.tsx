// The signed-in person's disc, on the phone's account button and in the sidebar: their photo, or the animal
// or face they go by, once the backend has said which; their initial until then (and when it fails).
import { Avatar, type AvatarProps } from "@/design-system/components/Avatar"
import { useSignedInPerson } from "@/domains/settings"

export function AccountAvatar(props: Omit<AvatarProps, "name" | "photo" | "picture">) {
	const { name, photo, picture } = useSignedInPerson()
	return <Avatar name={name} photo={photo} picture={picture} {...props} />
}
