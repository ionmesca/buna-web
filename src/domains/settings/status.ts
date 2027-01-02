// What the shell shows of the account before the Settings room loads: the person's face and name on
// the account button and in the sidebar.
import { api, querySpec, remembered, useBackendQuery, useSession } from "@/backend"
import { currentUserSchema } from "@/backend/schemas/settings"

const currentUserSpec = remembered(
	querySpec(api.users.getCurrentUser, {}, (raw) => currentUserSchema.parse(raw)),
)

/** The signed-in person as the backend's users table knows them (member rows use this id). */
export function useCurrentUser(signedIn = true) {
	return useBackendQuery(signedIn ? currentUserSpec : "skip")
}

/** Who is signed in, the same everywhere they are shown. What sign-in already knows stands in until
 *  the backend answers with the rest; before the session itself has answered (a presumed open), the
 *  person this device last showed. Somebody without a name goes by their email's first part, as
 *  the backend names them in the members list. */
export function useSignedInPerson(): {
	name: string
	email: string
	photo: string | null
	picture: string | null
} {
	const session = useSession()
	const known = session.status === "signedIn" ? session.user : null
	const presumed = session.status === "loading" && session.presumed !== undefined
	const me = useCurrentUser(known !== null || presumed)
	const user = me.status === "ready" ? me.data : null
	const email = user?.email || known?.email || ""
	const name = user?.name?.trim() || known?.name.trim() || email.split("@")[0] || ""
	return { name, email, photo: user?.photo ?? null, picture: user?.picture ?? null }
}
