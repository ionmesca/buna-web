// Who is signed in (native ProfileCard): photo, name and email. The same row on Settings' home, where
// it opens Account, and at the top of Account.
import type { ReactNode } from "react"
import { Avatar } from "@/design-system/components/Avatar"
import { useSignedInPerson } from "../data"
import { Row } from "./parts"

export function ProfileRow({ trailing }: { trailing?: ReactNode }) {
	const { name, email, photo, picture } = useSignedInPerson()
	return (
		<Row
			leading={<Avatar name={name} photo={photo} picture={picture} size={58} />}
			title={<span className="text-row-title">{name || "Your account"}</span>}
			detail={email ? <span className="block truncate text-subtitle">{email}</span> : undefined}
			trailing={trailing}
			className="py-md"
		/>
	)
}
