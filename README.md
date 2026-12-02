# Poker Timer frontend

React and TypeScript, built and served with Vite. `@vitejs/plugin-react` provides Fast Refresh on top of Vite's hot module replacement.

## Running locally against a backend stage

`pnpm dev` serves the app on `http://localhost:3333` and proxies `/api` to the backend set by `VITE_API_ORIGIN` in 
`.env.development` or `.env.development.local`, the later overrides it with your personal stage url:

Signing in from localhost only works against a personal stage deployed for it. Cognito sends the sign-in req back to 
one origin per stage. `dev` and `prod` send it back to their own CloudFront address, not to localhost. 

To sign in locally, make localhost your personal stage's app origin, deploy it, then point the proxy at it:

1. In `backend-poker-timer`, create `.env.<your-name>` at project root, containing 
   `LOCAL_FRONTEND_ORIGIN=http://localhost:3333`. SST loads it and git ignores it.
2. Deploy: `pnpm sst deploy --stage <your-name>`.
3. Copy the `url` from that commands output
3. Come back here, set `VITE_API_ORIGIN` to the URL output from the `sst deploy` command in `.env.development.local`
4. Restart `pnpm dev` to pick it up.


```sh
# .env.development.local
VITE_API_ORIGIN=https://<personal-stage-url>
```



`vite.config.ts` reads the URL with Vite's `loadEnv`, because Vite loads `.env` files into `import.meta.env` only after the config has run. Vite reads the files in this order, and each later file overrides earlier ones:

1. `.env`
2. `.env.local`
3. `.env.[mode]` (`.env.development` for `pnpm dev`)
4. `.env.[mode].local`

Variables already set in the shell override every file. Git ignores `*.local` files here.

- Use Chrome or Firefox. Safari won't keep the `Secure` session cookie on `http://localhost`.
- While the stage is deployed this way, its own CloudFront address can't sign in. Rename or delete `.env.<your-name>` and deploy again to switch back.
- The backend README's "Serve a local frontend dev server from a personal stage" has the details.

## Deployment and CI setup

`dev` and `prod` are deployed only by CI. These pieces are created by hand, once, and CI depends on every one of them.

### AWS account

| Piece                | Fact                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend deploy role | `github-poker-timer-frontend`, assumed through GitHub's OIDC provider. Its trust policy admits only this repo's `dev` and `prod` GitHub environments; its policy lists, gets, puts and deletes objects in the `dev` and `prod` frontend buckets and creates and reads invalidations on their two distributions. Both files live in the backend repo, `infra/aws-account/frontend-deploy-role-*.json`, and its README's AWS table has the role's row. |

### GitHub

| Where                                  | Name                  | Value                                                                                                                                          |
| -------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev` and `prod` environment variables | `AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::<account-id>:role/github-poker-timer-frontend`                                                                                   |
|                                        | `FRONTEND_BUCKET`     | the stage's frontend bucket, from the backend's deploy outputs                                                                                 |
|                                        | `DISTRIBUTION_ID`     | the stage's CloudFront distribution, from the backend's deploy outputs                                                                         |
| `prod` environment                     | Required reviewers    | whoever approves `prod` deploys, following "Approving `prod`" below                                                                            |
| Contracts package                      | Manage Actions access | this repo, with read access, so `GITHUB_TOKEN` can install it in Actions                                                                       |
| `master` ruleset                       | Rules                 | pull request required with 0 approvals; the `check` job must pass with the branch up to date; no force pushes. Repository admins may bypass it |

`FRONTEND_BUCKET` and `DISTRIBUTION_ID` change only if the backend replaces the bucket or distribution. The upload then fails, and both the variables and the role's policy need the new names.

## CI/CD

- **PR gate** (`.github/workflows/pr-gate.yml`): `pnpm lint`, `pnpm test` and `pnpm build` on every pull request, in the job `check` that the `master` ruleset requires.
- **Deliver** (`.github/workflows/deliver.yml`): every push to `master` builds once, deploys `dev`, then waits for a reviewer's approval in the `prod` environment and deploys `prod`.
  - The `build` job installs dependencies, runs lint, tests and the build, and uploads `dist/` as an artifact. It has no AWS credentials, so no dependency's code can reach AWS.
  - Each stage's upload (`.github/workflows/upload-stage.yml`) downloads `dist/`, assumes the role and runs `scripts/deploy/deploy.ts`, with no project dependencies installed.
  - Each stage's job has its own concurrency group, `deliver-dev` and `deliver-prod`, so a `prod` job waiting for approval never holds up a later push's `dev` deploy. A running deploy is never cancelled; a newer run's job replaces an older one still pending in the group. If an older run's `prod` job is waiting for approval and holds the group, reject it in the Actions tab, then approve the newest run's.
  - **Approving `prod`:** a frontend change that needs a newer contracts version is approved for `prod` only after that backend release is live on `prod`. Nothing checks this automatically. Contracts 1.3.0 makes `MemberSummary.isAdmin` and `username` required, so the frontend on 1.3.0 waits for the backend's admins-in-the-app change (backend issues #34 and #35, PRs #40 and #42) to reach `prod`.
- **What an upload does** (`scripts/deploy/deploy.ts`):
  1. Syncs `assets/` with `Cache-Control: public, max-age=31536000, immutable`, since Vite hashes those names, without deleting anything.
  2. Syncs everything else, chiefly `index.html`, with `Cache-Control: no-cache`, deleting files outside `assets/` that the build no longer has.
  3. Prunes `assets/`: keeps every file named in the new build's `.vite/manifest.json` or in the live one it replaces, and deletes the rest, so a tab open across one deploy still loads its chunks. With no live manifest it deletes nothing and logs a warning; when the live manifest already names the same files, as on a re-run deploy, it deletes nothing either.
  4. Invalidates `/*` and waits for the invalidation to complete.
