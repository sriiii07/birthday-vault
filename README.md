# The Birthday Vault

**Status:** the friend-facing site and the database are built. The `/admin` dashboard is **not included yet**, so there is no in-app way to add friends, letters or photos so far.

## 1. Create the database
1. Create a free project at supabase.com.
2. SQL Editor -> paste all of `supabase/schema.sql` -> Run.

## 2. Storage buckets
`schema.sql` creates them. Check under Storage that you see `birthday-photos`, `stickers` and `birthday-audio`, all public.

## 3. Your admin user
1. Authentication -> Users -> Add user (email + password, auto-confirm).
2. Turn **off** "Allow new users to sign up" in the Authentication settings.
3. SQL Editor, with your email:
```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict do nothing;
```
Only accounts listed in `admins` count as admin, even if someone else manages to sign up.

## 4. Run and deploy
```bash
cp .env.example .env    # fill in your Project URL and publishable key
npm install
npm run dev
```
On Vercel: import the repo, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as environment variables, deploy. `vercel.json` already handles page rewrites (`public/_redirects` does the same on Netlify).

## Good to know
- Free Supabase projects can be paused after about a week without activity. Open the dashboard before a birthday to check yours is awake.
- Photos and audio are in public buckets: the files can't be listed by visitors, but anyone who has a file's exact link can open it.
- Short secret answers can be guessed, since retries are unlimited.
- Birthdays lock again each 1 January until their date comes round. 29 February opens on the 28th in non-leap years.
