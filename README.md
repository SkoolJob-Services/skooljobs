# skooljobs

SkoolJobs web app (React + Vite, installable PWA, Android build via Capacitor).
Teachers find jobs and apply; schools post jobs and manage applicants; SkoolJobs
admins review jobs and schools.

## Run

```bash
export NEXUS_NPM_AUTH=<base64 of user:password>   # Nexus npm registry, see .npmrc
npm install
npm run dev:mock   # in-browser mock signup service, OTP is always 123456
npm run dev        # against real services (copy .env.example to .env.local)
npm run build && npm run preview
npm test           # unit tests;  npm run typecheck  checks the TypeScript parts
```

Mock roles come from how the account was created, never from the email text:
self-signup is always Teacher; a School admin comes only from an invite. To try
the school flow: log in as `admin@skooljobs.com` → Invite Schools → copy the test
link → log out → open the link → sign up with OTP 123456 → log in with the
invited email → School dashboard. Identifiers that never signed up log in as
Teacher. Mock invites and accounts live in localStorage (`skooljobs_mock_*`).

`npm run dev` and every build use the server only: no demo logins (`admin@skooljobs.com` / `hr@school.in` need a real
account there), no sample jobs, nothing read from a mock store. `VITE_API_PROXY_TARGET` says which server `npm run dev`
talks to. School Settings shows a notice, because the services have no endpoints yet for team members, ownership
transfer or account deletion.

## Login, signup and invites

Same pages and code as **cattlemgmtapp**, against the signup service
(`@app/signup-api`, base path `API_BASE_URL`, default `/api/signup`):

| Page | Flow |
|---|---|
| `/login` → `/login/verify` | OTP to email or phone → access token |
| `/signup` → `/signup/verify` → `/signup/done` | Teacher self-signup (tenant `selfSignupTypes`: `TEACHER`) |
| `/invite?token=…` → `/invite/verify` | Schools and school members join by invite |

- Every request carries `X-Client-Id` / `X-Tenant-Code` (`CLIENT_ID`, `TENANT_CODE`) and,
  after login, `Authorization: Bearer <token>` — also the job/school/teacher/application
  clients in `src/services` (`serviceHttp` in `src/api/httpClient.ts`).
- The role comes from the token (`src/features/auth/roles.ts`):

  | Backend role | Area |
  |---|---|
  | `ADMIN` | `/admin` |
  | `HEAD_ADMIN` (not in the backend mapping yet) | `/head-admin` |
  | `SCHOOL_ADMIN`, `SCHOOL_MEMBER` | `/school` |
  | `TEACHER` | `/teacher` |

- The existing pages read the user from `localStorage.currentUser`; `src/features/auth/legacyUser.ts`
  keeps it in step with the session (`role`: `admin` / `headAdmin` / `employer` / `candidate`).
  New code should use `useAuth()`.

Code layout: `src/api` (signup client + mock), `src/config/env.ts` (runtime settings),
`src/features/{auth,login,signup,invite,tenant}`, `src/components/auth`, `src/styles/auth.css`.
The rest of the app (`src/pages`, `src/layouts`, `src/components`, `src/services`) is JavaScript.

## Deployment

Built and deployed like every UI app (ci-library):

- **CI** `platform-frontend-build`: `npm ci`, `npm run test:ci`, `npm run build`, image
  `repo.cloudstry.com:8085/<org>/app/skooljobs:<version>-<build>` (version from `package.json`).
- **CD** `platform-deploy`: settings from the deployment repo `apps/skooljobs/<env>.env`
  (`API_BASE_URL`, `CLIENT_ID`, `TENANT_CODE`, `DEFAULT_COUNTRY_CODE`, `USE_MOCK_API`, optional `APP_PORT`),
  written into `/env.js` when the container starts — one image for every environment.
- Routes (domain, `/api/<service>/`, HTTPS) come from the edge pipeline: `/` → `skooljobs:<APP_PORT>`,
  `/api/signup/`, `/api/job/`, `/api/school-profile/`, `/api/teacher-profile/`, `/api/application/`,
  `/api/async-notification/`, `/ws/notifications` (WebSocket upgrade).

## Applications: admin first, then the school

A teacher's application goes to Admin -> Applications. The admin shortlists one or several, which shares them with the
school that posted the job, or rejects them with a reason. The school works as before from there; rejecting asks for a
reason and "Mark as Selected" closes it. The admin sees every event of an application, and per teacher (also in
Admin -> Teachers -> View) how many jobs they applied for, where they were selected, and where rejected and why.
Code: `src/features/admin/applications.js`, `src/pages/admin/AdminApplications.jsx`, `src/components/admin/`.

## Lists of values (dropdowns)

No dropdown list is kept in the app. Each module's lists come from its own service, which reads them
from system-configuration (row `skooljobs:<Service>:ListOfValues`) for the caller's tenant:

| `useLists(…)` | Endpoint | system-configuration `serviceName` |
|---|---|---|
| `"teacher"` | `GET /api/teacher-profile/teachers/config` | `Teacher` |
| `"school"` | `GET /api/school-profile/school-profiles/config` | `School` |
| `"job"` | `GET /api/job/jobs/config` (also without a login: public job search) | `Job` |
| `"application"` | `GET /api/application/applications/config` | `Application` |

- An item is `{ code, label, parent?, attributes? }`: the code is saved, the label is shown. Never
  change the code of an item in use; change its label.
- To add or rename an item, edit the row's payload; it shows within 5 minutes (service cache).
- The app keeps the last good copy on the device. `npm run dev:mock` uses `src/mocks/lists`.
- Use `components/ui/SearchSelect.jsx` for every dropdown: it filters from the first typed character
  on the start of any word.
- Still in code on purpose: workflow statuses (`src/lib/statusOptions.js`), publish now / later, contract
  payment type, resume fonts and spacing, phone country codes on the login pages, and years.

## Other

- `API Specification/`, `Datamodel/`: shown at `/api-specification-and-datamodel`; `npm run swagger` serves the spec locally.
- `docs/dropdown-*.md`: history of the former `dropdown/` JSON files, replaced by the lists of values above.
- `android/`, `capacitor.config.json`: Android app (`npx cap sync android` after `npm run build`).
