// Convex trusts the tokens Better Auth signs (keys in the component's own tables).
import { getAuthConfigProvider } from "@convex-dev/better-auth/auth-config"
import type { AuthConfig } from "convex/server"

export default { providers: [getAuthConfigProvider()] } satisfies AuthConfig
