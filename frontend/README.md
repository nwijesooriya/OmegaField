# Fieldline Sports frontend

Next.js App Router, TypeScript and Tailwind CSS. Routes live in `app/` (this checkout does not use a `src/` directory).

## Run locally

1. Install existing dependencies with `npm install` if needed.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_API_URL` to the backend origin, without `/api`, matching `PORT` in `../backend/.env`. The default is `http://localhost:5000`.
4. Run the backend using `npm run build` then `npm start` from `../backend`.
5. Run `npm run dev` here and open the URL printed by Next.js.

On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.
Restart Next.js after changing environment variables.

### MongoDB connectivity

The backend verifies MongoDB with a ping before it starts listening. If Atlas reports a TLS alert and the browser then reports a failed `/api/news` request, fix the database connection first: confirm the Atlas cluster is running, copy its current Node.js connection URI, URL-encode special characters in the database password, allowlist the machine's current public IP, and verify DNS SRV lookups and outbound TLS access. Do not disable TLS certificate verification. For local development, use the local MongoDB URI shown in `backend/.env.example`.

## Phase 1 data

Public news, categories and advertisements are loaded from MongoDB through the Express API. Without database records, public pages show deliberate empty states rather than invented content.

`lib/news.ts` loads published articles from the Express `/api/news` endpoint for the homepage, categories, articles and search. News API and auth requests share `NEXT_PUBLIC_API_URL`; server news requests can override it with `BACKEND_API_URL`.

Existing article fields are preserved for backend compatibility. The five seeded categories remain the local fallback, and active MongoDB categories drive the home sections and category routes. Articles use their saved slug for public URLs.

Advertisements are loaded from MongoDB through `/api/advertisements/active`, with placement and date-window filtering enforced by the backend.

## Admin CMS

Administrators can use `/admin/dashboard`, `/admin/articles`, `/admin/advertisements`, `/admin/users` and `/admin/categories`. The existing Express API enforces the `ADMIN` role on management endpoints; client-side route guards are only a navigation aid.

- Article writes are available under `/api/admin/articles`; published entries feed the homepage, categories and `/news/[slug]`. Draft and archived articles are excluded from public reads. Article content is saved as sanitized HTML from the Tiptap editor.
- Advertisement management is available under `/api/advertisements`. Supported placements are the homepage banner/sidebar, category sidebar and article banner. The public endpoint returns only active campaigns within their configured date range.
- User management is available under `/api/user`. New users receive a one-time generated temporary password and must change it before using the application. No invitation email is sent. Password hashes are never included in user API responses.
- Featured article and advertisement image uploads use the authenticated `/api/admin/uploads` endpoint (JPEG, PNG, WebP or GIF, up to 5 MB) and are served from `backend/uploads`, not stored in MongoDB. That folder is Git-ignored. Deployments must provide persistent storage or replace this local storage before using multiple backend instances.
- Article “delete” archives the story; advertisement “delete” archives and disables its campaign while retaining the record. User deletion is permanent, but the last active administrator cannot be demoted, disabled or deleted.
- There is no comments system, so the dashboard does not display comment statistics. Inline article-body images and email invitations are not implemented because no existing image-body storage or email service was present.

## Routes and components

- `/`: homepage with lead and secondary stories, latest news, headlines and reusable sport sections.
- `/cricket`, `/football`, `/rugby`, `/athletics`, `/other-sports`: shared category page with query-based pagination.
- `/news/[slug]`: article detail, related stories and advertisement placement.
- `/search?q=...`: local keyword search; `page` preserves the query while paginating.
- `/about`, `/contact`, `/privacy`, `/terms`: preview information pages.
- Existing `/login`, `/register`, `/profile`, role dashboards and `/unauthorized` remain available. `/signup` redirects to `/register`.

Existing Navbar, Header, Footer, NewsCard, FeaturedCard, HeroGrid, Sidebar, Container and SectionTitle components are reused. PublicShell shares page chrome without changing auth layouts.

Authentication uses the Express JWT/bcrypt endpoints and stores accounts in MongoDB. In development, the default admin is `admin@sportsnews.local` (or username `admin`) with password `admin123`; production must configure `ADMIN_EMAIL`, `ADMIN_PASSWORD` and a `JWT_SECRET` of at least 32 characters to bootstrap an admin safely. Gender and date of birth collected by the existing registration UI are not currently stored. Password recovery and Remember me are not connected.

## Checks

- `npm run lint`
- `npm run build` (includes TypeScript checking)
- `npm start` for the production server

Backend checks are `npm run check`, `npm run build` and `npm test` from `backend/`. Database-backed CRUD flows require a reachable MongoDB instance.

Google Fonts are fetched by the existing `next/font` configuration during builds, so network access may be required. MongoDB is used for authentication accounts; live scores, comments, paywalls and advanced ad systems have not been added.

Local environment files, build output and QA artifacts are ignored by Git; only environment examples should be committed.
