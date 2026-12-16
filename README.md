# Bhagavad Gita site with Supabase

The website uses Supabase for chapter data, admin authentication, and image/audio storage. It is a static website and does not need a Node server. Host the project files on any static web host (for example, Cloudflare Pages, Netlify, or GitHub Pages) and use Supabase for the backend.

## 1. Create the Supabase backend

1. Create a Supabase project.
2. In the Supabase SQL Editor, run `supabase/schema.sql`.
3. In Project Settings → API, copy the Project URL and the public anon/publishable key into `supabase-config.js`.
4. In Authentication settings, disable public sign-ups after creating the admin account. Create an admin user in Authentication → Users.
5. Copy that user's UUID, then run this in the SQL Editor:

   ```sql
   insert into public.site_admins (user_id)
   values ('PASTE-THE-AUTH-USER-UUID-HERE');
   ```

   Only users listed in `site_admins` can edit chapter content or upload media. Never put a Supabase `service_role` key in this website.

## 2. Initialize chapter content

1. Publish the site files to a static host with `mahabharat.html` at the site root.
2. Open `/admin.html` on the published site and sign in with the Supabase admin email and password.
3. If the database has no chapters yet, click **Import current 18 chapters**. This imports the text and existing image/audio paths from the public page into Supabase.
4. Edit and save chapters, or upload replacement image/audio files. The public page reads saved chapter content from Supabase.

The import button requires the admin page and `mahabharat.html` to share the same site root. The uploaded media bucket is public for reading so the public chapter images and audio can be played; only authorized admins can upload, update, or delete bucket files. Configure Supabase Auth's allowed redirect/site URLs to include the deployed website URL.

## Local preview

After configuring `supabase-config.js`, serve the folder with any local static web server and open the site through `http://localhost`; direct `file://` opening does not reliably support Supabase/browser modules or authentication.

The Supabase URL and anon/publishable key are intended to be public in browser code. Database and Storage Row Level Security policies in `supabase/schema.sql` protect write operations. Keep admin passwords private and do not expose a service-role key.
