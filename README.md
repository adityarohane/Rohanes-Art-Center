# Rohane's Art Center

The production app is a Node.js + Express storefront for Rohane's Art Center. It serves the public site and admin UI from `public/`, exposes the `/api` routes, and stores users, paintings, enquiries, carts, orders, and audit logs in Supabase.

## Local development

Requirements: Node.js 20 or newer and a Supabase project.

1. Install dependencies and create the environment file:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

2. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRONTEND_ORIGINS` in `.env`.

3. Run the SQL files in the Supabase SQL Editor:

   - `supabase/schema.sql`
   - `supabase/enquiry-tables.sql`

   If this is an existing installation, also run `supabase/patch.sql`. This patch now includes the `portfolio_content` table used by the admin Portfolio editor. It stores a draft and a separately published JSON document so public visitors only see explicitly published changes.

   If you need to preserve the existing local data, set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`, then run `npm run migrate` once. Do not run the migration repeatedly against a live system without checking its upsert behavior first.

4. Check and start the app:

   ```powershell
   npm run check
   npm start
   ```

Open `http://localhost:3000`. The liveness endpoint is `http://localhost:3000/health` and should return JSON with `status: "ok"`.

Authentication uses Supabase Auth with HttpOnly, SameSite cookies for the access and refresh tokens. Existing browser sessions are exchanged for cookies once, and the server rotates the refresh token through `/api/auth/refresh`. Keep the service-role key server-only; only the server talks to Supabase Auth.

For an existing project, run `supabase/security-hardening.sql` once after the other schema files. It removes the broad profile update policy so users cannot change their own role or status. Email confirmation should remain enabled in Supabase Auth.

Google sign-in is available from the auth modal once Google is enabled in Supabase Authentication → Providers. Create a Google OAuth web client in Google Cloud, set its authorized redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`, paste the client ID and secret into the Supabase Google provider, and add each deployed site URL to Supabase Authentication → URL Configuration → Redirect URLs. The app automatically returns users to the site root after Google completes.

For development with automatic restarts, use `npm run dev`.

## Production deployment

Set the same environment variables in the hosting provider; never commit `.env` or expose `SUPABASE_SERVICE_ROLE_KEY` to browser code. Set `FRONTEND_ORIGINS` to the exact HTTPS origin(s) that are allowed to call the API, separated by commas.

The included container is suitable for a Node-compatible host:

```powershell
docker compose up -d --build
```

The container listens on port 3000 and binds to `0.0.0.0`. Put HTTPS termination, a custom domain, and platform-level backups/monitoring in front of it. Supabase remains the managed database and authentication service.

Before each release:

```powershell
npm ci
npm run check
```

Then verify `/health`, the public shop, email-confirmed sign-up/sign-in, Google sign-in, an enquiry submission, a pending WhatsApp order, and the admin dashboard in the deployed environment.

## Database and maintenance

Schema changes belong in `supabase/` and should be applied through the Supabase SQL Editor or the project migration workflow. Keep `supabase/schema.sql` and `supabase/enquiry-tables.sql` in sync with any route changes.

The optional `scripts/patch-schema.js` script requires `SUPABASE_PROJECT_REF` and `DB_PASSWORD`; it no longer contains database credentials. Rotate the database password in Supabase if the old local script was ever committed or shared.

The public portfolio falls back to `data/portfolio-default.json` until the first CMS publish. After applying the schema patch, open `/admin`, choose **Portfolio**, save the draft, and select **Publish live**. The editor supports profile details, social links, resume PDF, skills, projects with multiple images, experience, education, certifications, and public section visibility/order.

The root of this repository is the Rohane's Art Center deployment. The unrelated `vicecity_clip_studio/` folder is not included in the root app's Docker or Render deployment.
