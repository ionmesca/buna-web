# The household interface reads two backend queries; settings owns members and invites

- Date: 2026-10-04 (S10)
- Context: P0.3's stub had `readHousehold(raw, userId)` reading an `ownerId` field. The backend's
  `households:getHousehold` has no owner field; the signed-in person's role comes from
  `householdMembers:listHouseholdsForUser`. Five packages read the household interface, which
  has a 12-export budget, and Settings is a lazy room.
- Decision: `readHousehold(householdDoc, memberships)` joins the two reads; `useHousehold()`
  subscribes to both (and skips the household read when the person has no household, so the
  zero-household case is `null`, not an error). `servings` falls back to 2 and
  `measurementSystem` to metric (the backend coerces it too); Settings Preferences reads the
  stored values separately, so "Not set" stays honest (native "settings reports, never invents").
  `useSetupStatus()` asks `selfHost:setupStatus` only of the instance owner of a self-hosted
  install and reads everyone else as `null`. Member, invite, offer and token reads and writes
  live in `domains/settings` (only Settings uses them); `domains/household` keeps what other
  packages need plus `update_household` and `set_measurement_system`.
- Consequence: Other packages: `import { useHousehold, useInstanceStatus, useSetupStatus,
  setupDone } from "@/domains/household"`. The setup pill and Plan setup card will be exported
  from the same index (UI phase).
