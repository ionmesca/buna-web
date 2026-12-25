// The signed-in person's disc, on the phone's account button and in the sidebar: their photo once the
// backend has said they have one, their initial until then (and when it fails).
import { Avatar, type AvatarProps } from "@/design-system/components/Avatar"
import { useSignedInPerson } from "@/domains/settings"

export function AccountAvatar(props: Omit<AvatarProps, "name" | "photo">) {
	const { name, photo } = useSignedInPerson()
	return <Avatar name={name} photo={photo} {...props} />
}
