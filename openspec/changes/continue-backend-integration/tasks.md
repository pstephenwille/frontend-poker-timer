## 1. Production

- [x] 1.1 Deploy the frontend to `prod` from the latest `master` (see `handoff.md`, "Deploying the frontend by hand"): find `prod`'s frontend bucket by name with `aws s3api list-buckets`, and its distribution by its domain `d228ov3aayfbkh.cloudfront.net`; look at the bucket before `aws s3 sync dist/ … --delete`; verify after the invalidation that `/`, `/leaderboard`, `/tournaments/new` and `/me` serve the new bundle and `/api/leaderboard` answers 200. No backend change.
- [ ] 1.2 Run backend task 14.3 on `prod` through the real UI: sign in with Google; check that `__Host-session` is `HttpOnly`, `Secure`, `SameSite=Strict` and `Path=/` with no `Domain`, and that no token is readable by page scripts; record a Tournament with a photo (a second Google account must have signed in once, since a Tournament needs two Members); sign out and read the Leaderboard signed out. Verify the photo is served as WebP of at most 1600 px with no EXIF, through a signed URL that expires within an hour, and that the Winner ranks correctly. Then tick 14.3 in the backend's `tasks.md` and update its `handoff.md` in a backend PR.

## 2. Slice 4: profile and avatar

- [x] 2.1 Design slice 4: settle the open questions in `design.md` one at a time, recording each as a numbered Decision from 42; add slice 4's capability specs to this change and split its build into one task per PR below; verify `openspec validate continue-backend-integration --strict` passes
- [x] 2.2 Add **Me** to the account menu (Decision 33), linking to `/me` and held during play like the header's other links (Decision 31); verify app-level tests that it opens `/me` from Not Started and Paused and is disabled while Running and On Break
- [x] 2.3 Replace the placeholder `/me` (Decision 41) with the signed-in Member's avatar, display name, username and `MemberProfile` stats from `GET /api/members/{id}`, keeping Sign in when signed out (Decision 42); add `GET /api/members/{id}` to `src/testing/fake-backend.ts`; verify app-level tests for a Member with wins, one who hasn't played, and a visitor signed out
- [x] 2.4 Add the Username field with Save and Clear to `/me` (Decision 44): check with the contracts' `Username` schema before `PATCH /api/me`, show "That username is taken." on 409, and update the header's display name after either; verify app-level tests for saving, a taken name, a name that breaks the rules, and clearing
- [x] 2.5 **Backend PR:** add `avatarStatus` (`"google"`, `"processing"` or `"uploaded"`) to `Me`, with its tests and the `user-profiles` spec in `add-mvp-backend`; release contracts 1.2.0 and deploy to `dev` (Decision 43); verify the backend's `pnpm test`, `pnpm check`, `pnpm typecheck` and `openspec validate add-mvp-backend --strict`
- [x] 2.6 Move to contracts 1.2.0 and add "Change avatar" to `/me` (Decision 43): the Tournament photo's type and size checks, shared rather than copied; upload and confirm at once; show "Processing…" and fetch `GET /api/me` every couple of seconds until `avatarStatus` isn't `"processing"`; verify app-level tests for a good upload, a refused file, and processing finishing
- [x] 2.7 Add "Use Google avatar" to `/me`, shown only when `avatarStatus` is `"uploaded"`, calling `DELETE /api/me/avatar` (Decision 43); verify app-level tests that it shows only then and that the page and header show the Google avatar after
- [ ] 2.8 Deploy slice 4 to `dev` (`handoff.md`, "Deploying the frontend") and check it there: Me from the menu, the stats, a username saved, taken and cleared, an avatar uploaded from a phone and then removed

## 3. Admin UI

- [x] 3.1 Design the admin UI, recording each answer as a numbered Decision, and split its build into one task per PR here (Decisions 59–77, session 11)
- [x] 3.2 **Backend:** build the change `admins-in-the-app` in `../backend-poker-timer` (its tasks 1.1 and 2.1, one PR each: backend PRs #40 and #42), ending with the contracts release that adds `isAdmin` to `MemberSummary`, deployed to `dev`
- [x] 3.3 Add **Admin** to the account menu for Admins only, held during play, and the `/admin` page with its two refusals: "Only an Admin can see this page" for other Members and Sign in when signed out (Decision 65); add the admin routes to `src/testing/fake-backend.ts`; verify app-level tests for an Admin, a Member who isn't one, a visitor signed out, and Admin disabled while Running
- [x] 3.4 Add the Members section with the Deactivated badge and one-tap Deactivate and Reactivate, no actions on one's own row, the in-flight button, the failure banner and the 403 `admin_only` re-fetch (Decisions 66, 67 and 70); verify app-level tests for each row's actions, a refused action, and losing Admin mid-session
- [x] 3.5 Move to the contracts release from 3.2 and add the Admin badge and one-tap Make Admin and Remove Admin (Decision 66); verify app-level tests for granting and removing, and no Remove Admin on one's own row
- [x] 3.6 Add the Tournaments section: newest first, each row's date, Winner, Winning Hand, Pot, Participant count and Edit, and Show more following the cursor, with no Delete (Decision 68); verify app-level tests for one page and for Show more
- [x] 3.7 Add editing at `/admin/tournaments/:id`: the Record form filled in, Save sending only the changed fields and returning to `/admin`, Cancel, and deactivated Participants kept (Decision 69); verify app-level tests for changing one field, a deactivated Participant kept, and Cancel
- [x] 3.8 Let the edit form replace or remove the Tournament's photo (Decision 69); verify app-level tests for replacing and for removing it
- [ ] 3.9 **Human:** check the admin UI on `dev` with two Google accounts: make the second an Admin, remove it, deactivate and reactivate them, and edit a Tournament's Winning Hand and photo

## 4. Loose ends

- [ ] 4.1 Check, on `dev` or `prod`, that cancelling at Google shows "Sign-in was cancelled." Google shows Cancel only on its consent screen, which it skips once consent is given, so use a private window or remove the app at https://myaccount.google.com/connections first. It has been skipped twice.
- [ ] 4.2 Review the choices made while building slice 3 (`handoff.md`, "Choices made while building slice 3") and turn any change wanted into its own task here
- [x] 4.3 Drop a Participant who is no longer listed (deactivated) from the form's draft when the Participant list refreshes, so the backend doesn't refuse the save; verify an app-level test
- [x] 4.4 Parse backend responses leniently: ignore keys the frontend doesn't know, still check the keys it does, so a backend release that adds a field can deploy before or after the frontend moves to the new contracts version (Decision 83); verify app-level tests

## 5. Later: to be specced as their own changes

- [ ] 5.1 Tournament history: a page every Member can see, listing past Tournaments, each one openable, with Edit and Delete for its recorder and for Admins (deferred from the admin UI design, which gives editing to Admins only, on `/admin`)
- [ ] 5.2 Many groups: creating a group, joining one, Admin as a role within a group, and the Leaderboard, Members and Tournaments scoped to a group (deferred from the admin UI design, which keeps one group)
- [ ] 5.3 Retention: decide what is pruned (Tournament photos only, or whole Tournaments, e.g. older than 5 years), when, and what pruning means for the Leaderboard, a Member's stats and the Reigning Champion (deferred from the admin UI design, which has no Delete)
- [ ] 5.4 Use only the contracts' types in the frontend: settle whether the contracts package publishes types without Zod as a runtime dependency for the frontend, what replaces the frontend's runtime uses of schemas (checking a username with `Username` before saving, Decision 44, and a photo's type with `ImageContentType`), and what the frontend does with a malformed response once it no longer validates (Decision 83 made response parsing lenient as a stopgap)
