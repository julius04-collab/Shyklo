-- Shyklo database setup. Paste all of this into Supabase > SQL Editor and press Run.
-- It is safe to run again: nothing already saved is removed.
--
-- How it stays private: no table can be read or changed directly from the app. The app can only
-- call the functions below, and each one checks who is asking before it answers.

begin;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 24),
  born date not null,
  want text not null default 'Friends' check (want in ('Friends', 'Dating', 'Open to both')),
  mood text not null default 'Up for talking' check (mood in ('Up for talking', 'Replies slowly', 'Text only')),
  interests text[] not null default '{}' check (cardinality(interests) <= 5 and char_length(array_to_string(interests, '')) <= 200),
  bio text not null default '' check (char_length(bio) <= 160),
  photo text,
  blur text check (char_length(blur) <= 12000 and blur ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  show_age boolean not null default true,
  show_distance boolean not null default true,
  receipts boolean not null default false,
  banned boolean not null default false, -- tick this in the Table Editor to remove someone from Shyklo
  at timestamptz not null default now()
);
-- Only a rough position (about 1 km) is ever stored, and only while someone is visible.
create table if not exists public.presence (
  id uuid primary key references public.profiles on delete cascade,
  lat numeric(5, 2) not null check (lat between -90 and 90), lng numeric(5, 2) not null check (lng between -180 and 180),
  until timestamptz not null
);
create table if not exists public.waves (
  by uuid not null references public.profiles on delete cascade, to_id uuid not null references public.profiles on delete cascade,
  passed boolean not null default false, at timestamptz not null default now(), primary key (by, to_id), check (by <> to_id)
);
create index if not exists waves_to on public.waves (to_id);
-- Two people who both waved. a is always the smaller id, so a pair exists only once.
create table if not exists public.pairs (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.profiles on delete cascade, b uuid not null references public.profiles on delete cascade,
  a_answer text check (char_length(a_answer) <= 80), b_answer text check (char_length(b_answer) <= 80),
  a_friend boolean not null default false, b_friend boolean not null default false,
  a_read timestamptz not null default now(), b_read timestamptz not null default now(),
  at timestamptz not null default now(), unique (a, b), check (a < b)
);
create index if not exists pairs_b on public.pairs (b);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(), by uuid not null references public.profiles on delete cascade,
  text text not null default '' check (char_length(text) <= 500), photo text,
  quote uuid references public.posts on delete set null, was_quote boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists posts_at on public.posts (at desc);
create index if not exists posts_by on public.posts (by, at desc);
create index if not exists posts_quote on public.posts (quote);
create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(), post uuid not null references public.posts on delete cascade,
  by uuid not null references public.profiles on delete cascade, text text not null check (char_length(btrim(text)) between 1 and 400),
  at timestamptz not null default now()
);
create index if not exists replies_post on public.replies (post, at);
create index if not exists replies_by on public.replies (by, at);
-- kind: like, save or hide
create table if not exists public.marks (
  who uuid not null references public.profiles on delete cascade, post uuid not null references public.posts on delete cascade,
  kind text not null check (kind in ('like', 'save', 'hide')), at timestamptz not null default now(), primary key (who, post, kind)
);
create index if not exists marks_post on public.marks (post, kind);
create table if not exists public.messages (
  id uuid primary key, pair uuid not null references public.pairs on delete cascade, by uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('text', 'photo', 'video', 'voice', 'post', 'later')),
  text text check (char_length(text) <= 2000), path text, secs real, post uuid references public.posts on delete set null,
  at timestamptz not null default clock_timestamp()
);
create index if not exists messages_pair on public.messages (pair, at desc);
create index if not exists messages_by on public.messages (by, at desc);
create table if not exists public.blocks (
  by uuid not null references public.profiles on delete cascade, who uuid not null references public.profiles on delete cascade,
  at timestamptz not null default now(), primary key (by, who)
);
create index if not exists blocks_who on public.blocks (who);
-- Read these in the Table Editor. evidence holds the recent messages at the time of the report.
create table if not exists public.reports (
  id bigint generated always as identity primary key, by uuid references public.profiles on delete set null, who uuid,
  who_name text, post uuid, reason text not null check (char_length(reason) <= 80), evidence jsonb, done boolean not null default false, at timestamptz not null default now()
);
create index if not exists reports_post on public.reports (post);
create table if not exists public.activity (
  id bigint generated always as identity primary key, to_id uuid not null references public.profiles on delete cascade,
  who uuid not null references public.profiles on delete cascade, kind text not null, post uuid references public.posts on delete cascade,
  read boolean not null default false, at timestamptz not null default now()
);
create index if not exists activity_to on public.activity (to_id, at desc);
create index if not exists activity_who on public.activity (who);
-- Tells someone's open app that something changed. It says nothing about what.
create table if not exists public.pings (id uuid primary key references public.profiles on delete cascade, n bigint not null default 1);

do $$ declare t text; begin
  foreach t in array array['profiles','presence','waves','pairs','posts','replies','marks','messages','blocks','reports','activity','pings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
grant select on public.pings to authenticated;
drop policy if exists "own ping" on public.pings;
create policy "own ping" on public.pings for select to authenticated using (id = (select auth.uid()));
do $$ begin alter publication supabase_realtime add table public.pings; exception when duplicate_object then null; end $$;

-- ---------- helpers (the app can't call these) ----------
create schema if not exists inner_fn;
revoke all on schema inner_fn from public, anon, authenticated;

create or replace function inner_fn.me() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); b boolean;
begin
  select banned into b from public.profiles where id = u;
  if b is null then raise exception 'no_profile'; end if;
  if b then raise exception 'banned'; end if;
  return u;
end $$;
create or replace function inner_fn.blocked(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (by = x and who = y) or (by = y and who = x)) $$;
-- Two people match only if they share at least one thing they are here for.
create or replace function inner_fn.fits(x text, y text) returns boolean language sql immutable set search_path = '' as $$
  select (x <> 'Dating' and y <> 'Dating') or (x <> 'Friends' and y <> 'Friends') $$;
create or replace function inner_fn.ping(ids uuid[]) returns void language sql security definer set search_path = '' as $$
  insert into public.pings (id) select distinct x from unnest(ids) x order by x on conflict (id) do update set n = public.pings.n + 1 $$;
-- Distance as a rough step, and only when both people are visible right now.
create or replace function inner_fn.km(x uuid, y uuid) returns int language sql stable security definer set search_path = '' as $$
  select case when d < 2 then 2 when d < 3 then 3 when d < 5 then 5 when d < 10 then 10 when d < 20 then 20 when d <= 50 then 50 end from (
    select 111.2 * sqrt(power((p.lat - q.lat)::float8, 2) + power((p.lng - q.lng)::float8 * cos(radians(p.lat::float8)), 2)) d
    from public.presence p, public.presence q where p.id = x and q.id = y and p.until > now() and q.until > now()) s $$;
-- A clear photo opens only after both people have sent five messages.
create or replace function inner_fn.clear(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pairs p where p.a = least(x, y) and p.b = greatest(x, y)
    and (select count(*) from (select 1 from public.messages where pair = p.id and by = x and kind <> 'later' limit 5) m) = 5
    and (select count(*) from (select 1 from public.messages where pair = p.id and by = y and kind <> 'later' limit 5) m) = 5) $$;
-- What one person may see of another. Never includes the birthday, email or position.
create or replace function inner_fn.card(x uuid, y uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', o.id, 'name', o.name, 'bio', o.bio, 'interests', o.interests, 'mood', o.mood, 'blur', o.blur,
    'age', case when o.show_age then extract(year from age(o.born))::int end,
    'photo', case when o.photo is not null and inner_fn.clear(x, y) then o.photo end,
    'want', case when o.want <> 'Friends' and m.want <> 'Friends' then o.want end,
    'km', case when o.show_distance then inner_fn.km(x, y) end,
    'open', inner_fn.fits(o.want, m.want)))
  from public.profiles o, public.profiles m where o.id = y and m.id = x and not o.banned and not inner_fn.blocked(x, y) $$;
create or replace function inner_fn.cards(x uuid, ids uuid[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(c), '[]') from (select inner_fn.card(x, i) c from (select distinct unnest(ids) i) d) s where c is not null $$;
create or replace function inner_fn.slow_down(busy boolean) returns void language plpgsql set search_path = '' as $$
begin if busy then raise exception 'slow_down'; end if; end $$;
create or replace function inner_fn.can_see_post(x uuid, p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts o join public.profiles f on f.id = o.by where o.id = p and not f.banned and not inner_fn.blocked(x, o.by)
    and (o.by = x or (select count(distinct r.by) from public.reports r where r.post = o.id) < 3)) $$;
create or replace function inner_fn.pair_of(x uuid, y uuid) returns public.pairs language sql stable security definer set search_path = '' as $$
  select * from public.pairs where a = least(x, y) and b = greatest(x, y) $$;

-- ---------- account ----------
create or replace function public.save_me(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); o public.profiles; d date;
begin
  if u is null then raise exception 'signed_out'; end if;
  if p ->> 'photo' is not null and p ->> 'photo' not like 'me/' || u || '/%' then raise exception 'bad_photo'; end if;
  select * into o from public.profiles where id = u;
  if o.id is null then
    d := (p ->> 'born')::date;
    if d is null or d < now() - interval '110 years' then raise exception 'bad_birthday'; end if;
    if d > (now() - interval '18 years')::date then raise exception 'under_18'; end if;
    insert into public.profiles (id, name, born, want, mood, interests, bio, photo, blur) values (u, btrim(p ->> 'name'), d, coalesce(p ->> 'want', 'Friends'), coalesce(p ->> 'mood', 'Up for talking'),
      coalesce(array(select jsonb_array_elements_text(p -> 'interests')), '{}'), coalesce(btrim(p ->> 'bio'), ''), p ->> 'photo', p ->> 'blur');
  else
    perform inner_fn.me();
    update public.profiles set name = coalesce(btrim(p ->> 'name'), o.name), want = coalesce(p ->> 'want', o.want), mood = coalesce(p ->> 'mood', o.mood),
      interests = case when p ? 'interests' then array(select jsonb_array_elements_text(p -> 'interests')) else o.interests end, bio = coalesce(btrim(p ->> 'bio'), o.bio),
      photo = case when p ? 'photo' then p ->> 'photo' else o.photo end, blur = case when p ? 'photo' then p ->> 'blur' else o.blur end,
      show_age = coalesce((p ->> 'showAge')::boolean, o.show_age), show_distance = coalesce((p ->> 'showDistance')::boolean, o.show_distance), receipts = coalesce((p ->> 'receipts')::boolean, o.receipts)
    where id = u;
  end if;
end $$;
-- The app deletes the files first, because Supabase only allows that through its storage service.
create or replace function public.my_files() returns setof text language sql stable security definer set search_path = '' as $$
  select name from storage.objects where bucket_id = 'media' and owner_id = auth.uid()::text $$;
create or replace function public.delete_me() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); others uuid[];
begin
  if u is null then raise exception 'signed_out'; end if;
  select array_agg(case when a = u then b else a end) into others from public.pairs where u in (a, b);
  delete from auth.users where id = u;
  perform inner_fn.ping(coalesce(others, '{}'));
end $$;

-- Everything the app shows outside the feed: you, waves, chats, activity and blocked people.
create or replace function public.sync() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); m public.profiles; waves jsonb; chats jsonb; acts jsonb; ids uuid[];
begin
  if u is null then raise exception 'signed_out'; end if;
  select * into m from public.profiles where id = u;
  if m.id is null then return jsonb_build_object('me', null); end if;
  if m.banned then raise exception 'banned'; end if;
  insert into public.pings (id) values (u) on conflict do nothing;
  select coalesce(jsonb_object_agg(k, v), '{}') into waves from (
    select w.to_id k, 'sent' v from public.waves w where w.by = u and (inner_fn.pair_of(u, w.to_id)).id is null
    union all select w.by, 'in' from public.waves w where w.to_id = u and not w.passed and (inner_fn.pair_of(u, w.by)).id is null
      and not exists (select 1 from public.waves z where z.by = u and z.to_id = w.by)
    union all select case when p.a = u then p.b else p.a end, 'back' from public.pairs p where u in (p.a, p.b)) s;
  select coalesce(jsonb_agg(jsonb_build_object('id', o, 'pair', id, 'answer', mine, 'theirs', case when mine is not null then theirs end, 'at', at,
      'friend', case when i_f and o_f then 'yes' when i_f then 'sent' when o_f then 'in' else 'no' end,
      'seen', case when (select receipts from public.profiles where id = o) then o_read end,
      'unread', exists (select 1 from public.messages x where x.pair = s.id and x.by = o and x.at > i_read),
      'last', (select inner_fn.msg(x, u) from public.messages x where x.pair = s.id order by x.at desc limit 1))), '[]') into chats
  from (select p.id, p.at, case when p.a = u then p.b else p.a end o, case when p.a = u then p.a_answer else p.b_answer end mine, case when p.a = u then p.b_answer else p.a_answer end theirs,
      case when p.a = u then p.a_friend else p.b_friend end i_f, case when p.a = u then p.b_friend else p.a_friend end o_f,
      case when p.a = u then p.a_read else p.b_read end i_read, case when p.a = u then p.b_read else p.a_read end o_read
    from public.pairs p where u in (p.a, p.b)) s;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'who', who, 'postId', post, 'read', read, 'at', at) order by at desc), '[]') into acts
    from (select * from public.activity where to_id = u order by at desc limit 50) s;
  select array_agg(x::uuid) into ids from (select jsonb_object_keys(waves) x union select a ->> 'who' from jsonb_array_elements(acts) a) s;
  return jsonb_build_object(
    'me', jsonb_build_object('id', u, 'name', m.name, 'born', m.born, 'want', m.want, 'mood', m.mood, 'interests', m.interests, 'bio', m.bio, 'photo', m.photo, 'blur', m.blur),
    'prefs', jsonb_build_object('showAge', m.show_age, 'showDistance', m.show_distance, 'receipts', m.receipts),
    'until', (select until from public.presence where id = u and until > now()),
    'waves', waves, 'chats', chats, 'activity', acts, 'people', inner_fn.cards(u, coalesce(ids, '{}')),
    'blocked', (select coalesce(jsonb_agg(jsonb_build_object('id', b.who, 'name', f.name) order by b.at desc), '[]') from public.blocks b join public.profiles f on f.id = b.who where b.by = u));
end $$;
create or replace function inner_fn.msg(x public.messages, u uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', x.id, 'me', x.by = u, 'kind', x.kind, 'text', x.text, 'path', x.path, 'secs', x.secs, 'postId', x.post, 'at', x.at)) $$;

-- ---------- nearby ----------
create or replace function public.go_visible(lat float8, lng float8, hours int) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); t timestamptz := now() + make_interval(hours => least(greatest(hours, 1), 4));
begin
  insert into public.presence as p values (u, round(go_visible.lat::numeric, 2), round(go_visible.lng::numeric, 2), t)
    on conflict (id) do update set lat = excluded.lat, lng = excluded.lng, until = excluded.until;
  return t;
end $$;
create or replace function public.go_hidden() returns void language sql security definer set search_path = '' as $$ delete from public.presence where id = auth.uid() $$;
create or replace function public.nearby() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); here public.presence; w text;
begin
  select * into here from public.presence where id = u and until > now();
  if here.id is null then return '[]'; end if; -- you have to be visible to look around
  select want into w from public.profiles where id = u;
  return (select coalesce(jsonb_agg(inner_fn.card(u, s.id) order by s.d, s.id), '[]') from (
    select p.id, inner_fn.km(u, p.id) d from public.presence p join public.profiles f on f.id = p.id
    where p.id <> u and p.until > now() and p.lat between here.lat - 0.5 and here.lat + 0.5 and not f.banned and inner_fn.fits(f.want, w)
      and inner_fn.km(u, p.id) is not null and not inner_fn.blocked(u, p.id)
    order by 2, 1 limit 100) s);
end $$;
create or replace function public.person(who uuid) returns jsonb language sql stable security definer set search_path = '' as $$ select inner_fn.card(inner_fn.me(), who) $$;

-- ---------- waves ----------
create or replace function public.wave(who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); first boolean;
begin
  if who = u or inner_fn.card(u, who) is null then raise exception 'gone'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(u, who)::text || greatest(u, who)::text, 0)); -- both waving at once still makes one pair
  if exists (select 1 from public.waves where by = u and to_id = who) or (inner_fn.pair_of(u, who)).id is not null then return; end if;
  if exists (select 1 from public.waves where by = who and to_id = u) then
    insert into public.waves (by, to_id) values (u, who);
    insert into public.pairs (a, b) values (least(u, who), greatest(u, who)) on conflict do nothing;
    insert into public.activity (to_id, who, kind) values (who, u, 'waveback');
    update public.activity set read = true where to_id = u and activity.who = wave.who and kind = 'wave';
  else
    if not (inner_fn.card(u, who) ->> 'open')::boolean then raise exception 'not_open'; end if;
    perform inner_fn.slow_down((select count(*) from public.waves where by = u and at > now() - interval '1 day') >= 40);
    insert into public.waves (by, to_id) values (u, who);
    insert into public.activity (to_id, who, kind) values (who, u, 'wave');
  end if;
  perform inner_fn.ping(array[u, who]);
end $$;
create or replace function public.pass(who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me();
begin
  update public.waves set passed = true where by = who and to_id = u;
  delete from public.activity where to_id = u and activity.who = pass.who and kind = 'wave';
end $$;
create or replace function public.read_activity() returns void language sql security definer set search_path = '' as $$ update public.activity set read = true where to_id = auth.uid() and not read $$;

-- ---------- chats ----------
create or replace function public.answer(who uuid, a text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); p public.pairs := inner_fn.pair_of(u, who);
begin
  if p.id is null then raise exception 'gone'; end if;
  update public.pairs set a_answer = case when pairs.a = u then coalesce(a_answer, answer.a) else a_answer end, b_answer = case when pairs.b = u then coalesce(b_answer, answer.a) else b_answer end where id = p.id;
  perform inner_fn.ping(array[u, who]);
end $$;
create or replace function public.chat(who uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); p public.pairs := inner_fn.pair_of(u, who);
begin
  if p.id is null then raise exception 'gone'; end if;
  return (select coalesce(jsonb_agg(inner_fn.msg(m, u) order by m.at), '[]') from (select * from public.messages where pair = p.id order by at desc limit 200) m);
end $$;
create or replace function public.send(who uuid, m jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); p public.pairs := inner_fn.pair_of(u, who); k text := m ->> 'kind'; f text := m ->> 'path';
begin
  if p.id is null then raise exception 'gone'; end if;
  if (case when p.a = u then p.a_answer else p.b_answer end) is null then raise exception 'answer_first'; end if;
  perform inner_fn.slow_down((select count(*) from public.messages where by = u and at > now() - interval '1 minute') >= 60);
  if k = 'text' and coalesce(btrim(m ->> 'text'), '') = '' then raise exception 'empty'; end if;
  if k in ('photo', 'video', 'voice') and (f is null or f not like 'chat/' || p.id || '/' || u || '/%') then raise exception 'bad_file'; end if;
  if k = 'post' and not inner_fn.can_see_post(u, (m ->> 'postId')::uuid) then raise exception 'gone'; end if;
  insert into public.messages (id, pair, by, kind, text, path, secs, post) values ((m ->> 'id')::uuid, p.id, u, k, case when k = 'text' then m ->> 'text' end,
    case when k in ('photo', 'video', 'voice') then f end, (m ->> 'secs')::real, case when k = 'post' then (m ->> 'postId')::uuid end) on conflict (id) do nothing;
  update public.pairs set a_read = case when a = u then clock_timestamp() else a_read end, b_read = case when b = u then clock_timestamp() else b_read end where id = p.id;
  perform inner_fn.ping(array[u, who]);
end $$;
create or replace function public.read_chat(who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); mine boolean;
begin
  update public.pairs set a_read = case when a = u then clock_timestamp() else a_read end, b_read = case when b = u then clock_timestamp() else b_read end where id = (inner_fn.pair_of(u, who)).id;
  select receipts into mine from public.profiles where id = u;
  if mine then perform inner_fn.ping(array[who]); end if;
end $$;
-- Both people have to add each other to be friends.
create or replace function public.friend(who uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); p public.pairs := inner_fn.pair_of(u, who); had boolean; theirs boolean;
begin
  if p.id is null then raise exception 'gone'; end if;
  had := case when p.a = u then p.a_friend else p.b_friend end; theirs := case when p.a = u then p.b_friend else p.a_friend end;
  if yes then update public.pairs set a_friend = a_friend or a = u, b_friend = b_friend or b = u where id = p.id;
  else update public.pairs set a_friend = false, b_friend = false where id = p.id; end if; -- saying no, or removing, clears it for both
  delete from public.activity where kind in ('friend', 'friends') and ((to_id = u and activity.who = friend.who) or (to_id = friend.who and activity.who = u));
  if yes and not had then insert into public.activity (to_id, who, kind) values (friend.who, u, case when theirs then 'friends' else 'friend' end); end if;
  perform inner_fn.ping(array[u, friend.who]);
end $$;

-- ---------- safety ----------
create or replace function public.block(who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me();
begin
  if who = u then return; end if;
  insert into public.blocks (by, who) values (u, block.who) on conflict do nothing;
  delete from public.pairs where a = least(u, block.who) and b = greatest(u, block.who);
  delete from public.waves w where (w.by = u and w.to_id = block.who) or (w.by = block.who and w.to_id = u);
  delete from public.activity x where (x.to_id = u and x.who = block.who) or (x.to_id = block.who and x.who = u);
  perform inner_fn.ping(array[u, block.who]);
end $$;
create or replace function public.unblock(who uuid) returns void language sql security definer set search_path = '' as $$ delete from public.blocks b where b.by = auth.uid() and b.who = unblock.who $$;
create or replace function public.report(who uuid, post uuid, reason text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); target uuid := who; n text; ev jsonb;
begin
  perform inner_fn.slow_down((select count(*) from public.reports r where r.by = u and r.at > now() - interval '1 day') >= 30);
  if post is not null then
    select o.by, jsonb_build_object('text', o.text, 'photo', o.photo) into target, ev from public.posts o where o.id = report.post;
    if target is null then raise exception 'gone'; end if;
    insert into public.marks (who, post, kind) values (u, report.post, 'hide') on conflict do nothing;
  else
    select jsonb_agg(jsonb_build_object('by', m.by, 'kind', m.kind, 'text', m.text, 'path', m.path, 'at', m.at) order by m.at) into ev
      from (select * from public.messages where pair = (inner_fn.pair_of(u, target)).id order by at desc limit 50) m;
  end if;
  select name into n from public.profiles where id = target;
  if n is null or target = u then raise exception 'gone'; end if;
  insert into public.reports (by, who, who_name, post, reason, evidence) values (u, target, n, report.post, report.reason, ev);
  if report.post is null then perform public.block(target); end if;
end $$;

-- ---------- posts ----------
-- kind: all, friends, by (one person), saved, one (one post), search
create or replace function public.feed(kind text, arg text default null, before timestamptz default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); list uuid[]; q uuid[]; rep jsonb := '[]'; ppl uuid[];
begin
  select array_agg(s.id) into list from (
    select p.id from public.posts p
    where (before is null or p.at < before) and inner_fn.can_see_post(u, p.id)
      and (feed.kind = 'one' or not exists (select 1 from public.marks h where h.who = u and h.post = p.id and h.kind = 'hide'))
      and case feed.kind when 'all' then true
        when 'friends' then p.by = u or exists (select 1 from public.pairs f where f.a_friend and f.b_friend and f.a = least(u, p.by) and f.b = greatest(u, p.by))
        when 'by' then p.by = arg::uuid when 'one' then p.id = arg::uuid
        when 'saved' then exists (select 1 from public.marks k where k.who = u and k.post = p.id and k.kind = 'save')
        when 'search' then position(lower(btrim(arg)) in lower(p.text)) > 0 or exists (select 1 from public.profiles f where f.id = p.by and position(lower(btrim(arg)) in lower(f.name)) > 0) else false end
    order by p.at desc limit 30) s;
  select array_agg(p.quote) into q from public.posts p where p.id = any(list) and p.quote is not null and inner_fn.can_see_post(u, p.quote);
  if feed.kind = 'one' then
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'by', r.by, 'text', r.text, 'at', r.at) order by r.at), '[]') into rep
      from (select * from public.replies x where x.post = any(list) and not inner_fn.blocked(u, x.by) and not exists (select 1 from public.profiles f where f.id = x.by and f.banned) order by x.at desc limit 200) r;
  end if;
  select array_agg(x) into ppl from (select by x from public.posts where id = any(list || q) union select (r ->> 'by')::uuid from jsonb_array_elements(rep) r) s where x <> u;
  return jsonb_build_object('people', inner_fn.cards(u, coalesce(ppl, '{}')), 'replies', rep, 'ids', coalesce(to_jsonb(list), '[]'), 'posts', (
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'by', p.by, 'text', p.text, 'photo', p.photo, 'quote', p.quote, 'quoted', p.was_quote, 'at', p.at,
      'likes', (select count(*) from public.marks k where k.post = p.id and k.kind = 'like'),
      'liked', exists (select 1 from public.marks k where k.post = p.id and k.kind = 'like' and k.who = u),
      'saved', exists (select 1 from public.marks k where k.post = p.id and k.kind = 'save' and k.who = u),
      'count', (select count(*) from public.replies x where x.post = p.id and not inner_fn.blocked(u, x.by)))), '[]')
    from public.posts p where p.id = any(list || q)));
end $$;
create or replace function public.add_post(id uuid, text text, photo text, quote uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me();
begin
  if btrim(coalesce(add_post.text, '')) = '' and add_post.photo is null and add_post.quote is null then raise exception 'empty'; end if;
  if add_post.photo is not null and add_post.photo not like 'post/' || u || '/%' then raise exception 'bad_photo'; end if;
  if add_post.quote is not null and not inner_fn.can_see_post(u, add_post.quote) then raise exception 'gone'; end if;
  perform inner_fn.slow_down((select count(*) from public.posts p where p.by = u and p.at > now() - interval '1 day') >= 30);
  insert into public.posts (id, by, text, photo, quote, was_quote) values (add_post.id, u, btrim(coalesce(add_post.text, '')), add_post.photo, add_post.quote, add_post.quote is not null) on conflict do nothing;
end $$;
create or replace function public.delete_post(id uuid) returns void language sql security definer set search_path = '' as $$ delete from public.posts p where p.id = delete_post.id and p.by = auth.uid() $$;
create or replace function public.mark(post uuid, kind text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me();
begin
  if not yes then delete from public.marks m where m.who = u and m.post = mark.post and m.kind = mark.kind; return; end if;
  if not inner_fn.can_see_post(u, mark.post) then raise exception 'gone'; end if;
  insert into public.marks (who, post, kind) values (u, mark.post, mark.kind) on conflict do nothing;
end $$;
create or replace function public.add_reply(id uuid, post uuid, text text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := inner_fn.me(); o uuid;
begin
  if not inner_fn.can_see_post(u, add_reply.post) then raise exception 'gone'; end if;
  perform inner_fn.slow_down((select count(*) from public.replies r where r.by = u and r.at > now() - interval '1 hour') >= 60);
  insert into public.replies (id, post, by, text) values (add_reply.id, add_reply.post, u, btrim(add_reply.text)) on conflict do nothing;
  if not found then return; end if;
  select p.by into o from public.posts p where p.id = add_reply.post;
  if o <> u then insert into public.activity (to_id, who, kind, post) values (o, u, 'reply', add_reply.post); perform inner_fn.ping(array[o]); end if;
end $$;

-- ---------- photos, voice notes and videos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('media', 'media', false, 26214400, array['image/jpeg', 'video/*', 'audio/*'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Folders: me/<person>/, post/<person>/ and chat/<pair>/<person>/
create or replace function public.can_open_file(f text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); p text[] := string_to_array(f, '/');
begin
  if not exists (select 1 from public.profiles where id = u and not banned) then return false; end if;
  return case p[1] when 'me' then p[2] = u::text or inner_fn.clear(u, p[2]::uuid)
    when 'post' then p[2] = u::text or exists (select 1 from public.posts o where o.photo = f and inner_fn.can_see_post(u, o.id))
    when 'chat' then exists (select 1 from public.pairs where id::text = p[2] and u in (a, b)) else false end;
exception when others then return false;
end $$;
create or replace function public.can_add_file(f text) returns boolean language sql stable security definer set search_path = '' as $$
  select case split_part(f, '/', 1) when 'me' then split_part(f, '/', 2) = auth.uid()::text
    when 'post' then split_part(f, '/', 2) = auth.uid()::text and exists (select 1 from public.profiles where id = auth.uid() and not banned)
    when 'chat' then split_part(f, '/', 3) = auth.uid()::text and public.can_open_file(f) else false end $$;
drop policy if exists "shyklo read" on storage.objects;
drop policy if exists "shyklo add" on storage.objects;
drop policy if exists "shyklo delete" on storage.objects;
create policy "shyklo read" on storage.objects for select to authenticated using (bucket_id = 'media' and (owner_id = (select auth.uid())::text or public.can_open_file(name)));
create policy "shyklo add" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.can_add_file(name));
create policy "shyklo delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and owner_id = (select auth.uid())::text);

-- ---------- who may call what ----------
do $$ declare f record; begin
  for f in select p.oid::regprocedure s, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'inner_fn' or (n.nspname = 'public' and p.proname in ('save_me','my_files','delete_me','sync','go_visible','go_hidden','nearby','person','wave','pass','read_activity','answer','chat','send','read_chat','friend','block','unblock','report','feed','add_post','delete_post','mark','add_reply','can_open_file','can_add_file')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
notify pgrst, 'reload schema';
commit;
select 'Shyklo is ready' as result;
