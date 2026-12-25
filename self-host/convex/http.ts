// The HTTP routes: Better Auth's sign-in, session and token endpoints, open to the web app's origin.
import { httpRouter } from "convex/server"
import { authComponent, createAuth } from "./auth"

const http = httpRouter()
authComponent.registerRoutes(http, createAuth, { cors: true })

export default http
