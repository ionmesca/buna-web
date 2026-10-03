# The preview runs on a fresh Convex project

Status: accepted, 2026-10-03

The private preview needs a fresh start where the first account claims the instance. The shared
development deployment cannot give that (it already holds real users, and pushing to it replaces
functions the native debug builds and evals use), and production is never touched. So the preview's
backend is the development deployment of a separate Convex project made for it, deployed from the
backend's web branch: the same path a self-hoster takes. Every CLI call goes through
`scripts/lib/convex-guard.sh`, which refuses the shared and production deployments. If that project
cannot be created, the preview is reported blocked; there is no fallback to the shared deployment.
Scheduled model work is switched off on the preview so only the owner's own actions spend.
