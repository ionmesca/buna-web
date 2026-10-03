import { createRootRoute, Outlet } from "@tanstack/react-router"

// The shell (P1) replaces this with the app frame. Routes stay thin (AGENTS.md › Shape).
export const Route = createRootRoute({ component: Outlet })
