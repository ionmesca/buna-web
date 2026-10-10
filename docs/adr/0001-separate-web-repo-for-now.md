# Separate web repo for now

Status: accepted, 2026-10-03. The monorepo destination below is superseded by ADR 0015 (2026-10-10):
the backend stays private and this repo stays separate.

The web app starts in its own repository and talks to the existing Buna Convex backend, which stays in
its own repo. Backend changes the web needs land there additively, on a feature branch, and never change
an existing function's name, arguments or response shape (the native app depends on them). The single
public monorepo planned for the open-source release remains the destination; at that merge, the
generated `src/backend/api.gen.ts` is replaced by the backend's own generated API and little else moves.
Native product docs are private, so this repo references native paths and commits
(`docs/native-sources.md`) instead of copying them.
