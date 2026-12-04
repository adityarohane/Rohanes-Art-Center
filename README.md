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

   If this is an existing installation, also run `supabase/patch.sql`.

   If you need to preserve the existing local data, set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`, then run `npm run migrate` once. Do not run the migration repeatedly against a live system without checking its upsert behavior first.

4. Check and start the app:

   ```powershell
   npm run check
   npm start
   ```

Open `http://localhost:3000`. The liveness endpoint is `http://localhost:3000/health` and should return JSON with `status: "ok"`.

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

Then verify `/health`, the public shop, sign-in, an enquiry submission, and the admin dashboard in the deployed environment.

## Database and maintenance

Schema changes belong in `supabase/` and should be applied through the Supabase SQL Editor or the project migration workflow. Keep `supabase/schema.sql` and `supabase/enquiry-tables.sql` in sync with any route changes.

The optional `scripts/patch-schema.js` script requires `SUPABASE_PROJECT_REF` and `DB_PASSWORD`; it no longer contains database credentials. Rotate the database password in Supabase if the old local script was ever committed or shared.

The root of this repository is the Rohane's Art Center deployment. The unrelated `vicecity_clip_studio/` folder is not included in the root app's Docker or Render deployment.
