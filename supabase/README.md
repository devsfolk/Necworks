# Supabase setup

1. Open the Supabase project and go to SQL Editor. Run `supabase/migrations/001_init.sql`, then `supabase/migrations/002_admin_dashboard_summary.sql`.
2. In Authentication > Users, create the first admin user.
3. In SQL Editor, add that user's email to the admin list:

   ```sql
   insert into admins(email) values ('YOUR_EMAIL_HERE');
   ```

4. In Vercel, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for both Production and Preview. Use the project's URL and public anon key.
5. Never share keys in chat.
