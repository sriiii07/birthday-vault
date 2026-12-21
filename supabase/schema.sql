-- ============================================================
-- The Birthday Vault — database setup
-- Paste this whole file into Supabase -> SQL Editor -> Run.
-- Safe to run more than once: it never deletes your data.
-- ============================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create table if not exists public.birthdays (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  birth_month int not null check (birth_month between 1 and 12),
  birth_day int not null check (birth_day between 1 and 31),
  secret_question text not null,
  secret_answer_hash text not null,
  hint text,
  letter_message text not null,
  song_type text default 'none' check (song_type in ('none', 'spotify', 'audio')),
  song_url text,
  is_published boolean default true,
  force_unlock boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  -- rejects impossible dates such as 31 April (29 February is allowed)
  constraint birthdays_real_date check (
    birth_day <= case when birth_month = 2 then 29
                      when birth_month in (4, 6, 9, 11) then 30
                      else 31 end)
);

create table if not exists public.birthday_photos (
  id uuid primary key default gen_random_uuid(),
  birthday_id uuid not null references public.birthdays(id) on delete cascade,
  image_url text not null,
  caption text default '',
  sort_order int default 0,
  created_at timestamptz default now()
);

create table if not exists public.stickers (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  label text default '',
  category text not null check (category in ('error_cat', 'letter_decor')),
  created_at timestamptz default now()
);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  birthday_id uuid not null references public.birthdays(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 80),
  message text not null check (char_length(btrim(message)) between 1 and 10000),
  is_read boolean default false,
  created_at timestamptz default now()
);

create index if not exists birthday_photos_birthday_idx on public.birthday_photos (birthday_id, sort_order);
create index if not exists replies_created_idx on public.replies (created_at desc);

-- The only accounts allowed into /admin. Having a login is NOT enough.
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------- Helper functions ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.role() = 'authenticated'
     and exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

create or replace function public.can_receive_reply(p_birthday_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.birthdays where id = p_birthday_id and is_published);
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists birthdays_touch on public.birthdays;
create trigger birthdays_touch before update on public.birthdays
  for each row execute function public.touch_updated_at();

-- ---------- Public calendar view (safe columns only) ----------
-- This view deliberately runs with its owner's rights, so visitors can see
-- these columns without any access to the birthdays table itself.
-- Supabase's advisor may flag it as "security definer view": that is expected.
create or replace view public.public_birthdays_calendar as
  select id, name, birth_month, birth_day, secret_question, hint, is_published, force_unlock
  from public.birthdays
  where is_published = true;

-- ---------- Table permissions ----------
-- Start from nothing, then grant exactly what is needed.
revoke all on public.birthdays, public.birthday_photos, public.stickers,
              public.replies, public.admins, public.public_birthdays_calendar
  from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on public.birthdays, public.birthday_photos, public.stickers,
             public.replies, public.admins to service_role;

grant select on public.public_birthdays_calendar to anon, authenticated;

-- The answer hash is never readable or writable from the browser, even by the admin.
grant select (id, name, birth_month, birth_day, secret_question, hint, letter_message,
              song_type, song_url, is_published, force_unlock, created_at, updated_at)
  on public.birthdays to authenticated;
grant update (name, birth_month, birth_day, secret_question, hint, letter_message,
              song_type, song_url, is_published, force_unlock)
  on public.birthdays to authenticated;
grant delete on public.birthdays to authenticated;

grant select, insert, update, delete on public.birthday_photos to authenticated;

grant select on public.stickers to anon, authenticated;
grant insert, update, delete on public.stickers to authenticated;

grant insert (birthday_id, sender_name, message) on public.replies to anon, authenticated;
grant select, update, delete on public.replies to authenticated;

-- ---------- Row Level Security ----------
alter table public.birthdays       enable row level security;
alter table public.birthday_photos enable row level security;
alter table public.stickers        enable row level security;
alter table public.replies         enable row level security;
alter table public.admins          enable row level security;  -- no policies: invisible to browsers

drop policy if exists "admin manages birthdays" on public.birthdays;
create policy "admin manages birthdays" on public.birthdays
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin manages photos" on public.birthday_photos;
create policy "admin manages photos" on public.birthday_photos
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "anyone sees stickers" on public.stickers;
create policy "anyone sees stickers" on public.stickers
  for select to anon, authenticated using (true);

drop policy if exists "admin adds stickers" on public.stickers;
create policy "admin adds stickers" on public.stickers
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin edits stickers" on public.stickers;
create policy "admin edits stickers" on public.stickers
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin deletes stickers" on public.stickers;
create policy "admin deletes stickers" on public.stickers
  for delete to authenticated using (public.is_admin());

drop policy if exists "friends send replies" on public.replies;
create policy "friends send replies" on public.replies
  for insert to anon, authenticated with check (public.can_receive_reply(birthday_id));

drop policy if exists "admin reads replies" on public.replies;
create policy "admin reads replies" on public.replies
  for select to authenticated using (public.is_admin());

drop policy if exists "admin updates replies" on public.replies;
create policy "admin updates replies" on public.replies
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin deletes replies" on public.replies;
create policy "admin deletes replies" on public.replies
  for delete to authenticated using (public.is_admin());

-- ---------- RPC: create / edit a birthday ----------
create or replace function public.admin_upsert_birthday(
  p_id uuid,
  p_name text,
  p_birth_month int,
  p_birth_day int,
  p_secret_question text,
  p_secret_answer text,
  p_hint text,
  p_letter_message text,
  p_song_type text,
  p_song_url text,
  p_is_published boolean,
  p_force_unlock boolean
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_hash text;
begin
  if not public.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if nullif(btrim(p_name), '') is null
     or nullif(btrim(p_secret_question), '') is null
     or nullif(btrim(p_letter_message), '') is null then
    raise exception 'Name, secret question and letter are required';
  end if;

  if nullif(btrim(p_secret_answer), '') is not null then
    v_hash := crypt(lower(btrim(p_secret_answer, E' \t\r\n')), gen_salt('bf'));
  end if;

  if p_id is null then
    if v_hash is null then
      raise exception 'A secret answer is required for a new birthday';
    end if;
    insert into public.birthdays (name, birth_month, birth_day, secret_question, secret_answer_hash,
      hint, letter_message, song_type, song_url, is_published, force_unlock)
    values (btrim(p_name), p_birth_month, p_birth_day, btrim(p_secret_question), v_hash,
      nullif(btrim(p_hint), ''), p_letter_message, coalesce(p_song_type, 'none'),
      nullif(btrim(p_song_url), ''), coalesce(p_is_published, true), coalesce(p_force_unlock, false))
    returning id into v_id;
  else
    update public.birthdays set
      name = btrim(p_name),
      birth_month = p_birth_month,
      birth_day = p_birth_day,
      secret_question = btrim(p_secret_question),
      secret_answer_hash = coalesce(v_hash, secret_answer_hash),
      hint = nullif(btrim(p_hint), ''),
      letter_message = p_letter_message,
      song_type = coalesce(p_song_type, 'none'),
      song_url = nullif(btrim(p_song_url), ''),
      is_published = coalesce(p_is_published, true),
      force_unlock = coalesce(p_force_unlock, false)
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'That birthday no longer exists';
    end if;
  end if;

  return v_id;
end $$;

-- ---------- RPC: check a friend's answer ----------
-- p_tz_offset_minutes is how far the visitor's clock is ahead of UTC (India = 330).
-- The date itself always comes from the server clock, so changing a phone's date
-- does not open a letter early.
create or replace function public.verify_birthday_answer(
  p_birthday_id uuid,
  p_attempt text,
  p_tz_offset_minutes int default 0
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  b public.birthdays%rowtype;
  v_today date;
  v_year int;
  v_day int;
begin
  select * into b from public.birthdays where id = p_birthday_id and is_published = true;
  if not found then
    return jsonb_build_object('unlocked', false, 'reason', 'not_found');
  end if;

  v_today := ((now() at time zone 'utc')
              + make_interval(mins => greatest(-720, least(840, coalesce(p_tz_offset_minutes, 0)))))::date;
  v_year := extract(year from v_today)::int;
  v_day := b.birth_day;
  -- 29 February is celebrated on the 28th in non-leap years
  if b.birth_month = 2 and b.birth_day = 29
     and not (v_year % 4 = 0 and (v_year % 100 <> 0 or v_year % 400 = 0)) then
    v_day := 28;
  end if;

  if not coalesce(b.force_unlock, false) and make_date(v_year, b.birth_month, v_day) > v_today then
    return jsonb_build_object('unlocked', false, 'reason', 'future_locked');
  end if;

  if crypt(lower(btrim(coalesce(p_attempt, ''), E' \t\r\n')), b.secret_answer_hash) <> b.secret_answer_hash then
    return jsonb_build_object('unlocked', false, 'reason', 'wrong_answer');
  end if;

  return jsonb_build_object(
    'unlocked', true,
    'birthday', jsonb_build_object(
      'id', b.id, 'name', b.name, 'birth_month', b.birth_month, 'birth_day', b.birth_day,
      'letter_message', b.letter_message, 'song_type', b.song_type, 'song_url', b.song_url),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'image_url', p.image_url, 'caption', p.caption)
                       order by p.sort_order, p.created_at)
      from public.birthday_photos p where p.birthday_id = b.id), '[]'::jsonb)
  );
end $$;

-- ---------- Function permissions ----------
revoke all on function public.admin_upsert_birthday(uuid, text, int, int, text, text, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.admin_upsert_birthday(uuid, text, int, int, text, text, text, text, text, text, boolean, boolean) to authenticated;
revoke all on function public.verify_birthday_answer(uuid, text, int) from public;
grant execute on function public.verify_birthday_answer(uuid, text, int) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.can_receive_reply(uuid) to anon, authenticated;

-- ---------- Storage buckets ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('birthday-photos', 'birthday-photos', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif']),
  ('stickers',        'stickers',        true,  5242880, array['image/jpeg','image/png','image/webp','image/gif']),
  ('birthday-audio',  'birthday-audio',  true, 15728640, array['audio/mpeg','audio/mp3'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets serve files by their exact link. There is deliberately no
-- anonymous SELECT policy, so visitors cannot LIST everyone's photos.
drop policy if exists "vault admin reads files" on storage.objects;
create policy "vault admin reads files" on storage.objects for select to authenticated
  using (bucket_id in ('birthday-photos','stickers','birthday-audio') and public.is_admin());

drop policy if exists "vault admin uploads files" on storage.objects;
create policy "vault admin uploads files" on storage.objects for insert to authenticated
  with check (bucket_id in ('birthday-photos','stickers','birthday-audio') and public.is_admin());

drop policy if exists "vault admin updates files" on storage.objects;
create policy "vault admin updates files" on storage.objects for update to authenticated
  using (bucket_id in ('birthday-photos','stickers','birthday-audio') and public.is_admin());

drop policy if exists "vault admin deletes files" on storage.objects;
create policy "vault admin deletes files" on storage.objects for delete to authenticated
  using (bucket_id in ('birthday-photos','stickers','birthday-audio') and public.is_admin());

-- Make the API notice the new tables and functions straight away.
notify pgrst, 'reload schema';

-- ============================================================
-- LAST STEP (once): after creating your user under
-- Authentication -> Users, run this with YOUR email:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;
-- ============================================================
