-- OPERON CONNECT V2 Evolution — Supabase PostgreSQL Schema with Row Level Security (RLS)
-- Apply this schema in your Supabase SQL editor to migrate/back OPERON Connect with Supabase.
-- Existing user accounts and auth.users IDs are preserved via foreign keys to auth.users(id).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  email text default '',
  email_verified boolean not null default false,
  avatar_url text default '',
  banner_url text default '',
  bio text default '',
  pronouns text default '',
  status_text text default '',
  status_emoji text default '',
  presence_status text not null default 'online' check (presence_status in ('online', 'idle', 'dnd', 'offline')),
  theme_primary text default '#191e2a',
  theme_accent text default '#5b73e8',
  app_theme text not null default 'obsidian' check (app_theme in ('obsidian', 'midnight', 'forest', 'dusk', 'daylight')),
  avatar_frame text not null default 'cobalt',
  profile_effect text not null default 'none',
  name_font text not null default 'sans',
  social_links jsonb not null default '[]'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  platform_role text not null default 'member' check (platform_role in ('member', 'moderator', 'admin', 'owner')),
  coins integer not null default 250 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  suspended boolean not null default false,
  suspended_reason text default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are readable by authenticated users"
  on public.profiles for select
  using (auth.role() = 'authenticated');

create policy "Users can update safe profile fields only"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and platform_role = (select p.platform_role from public.profiles p where p.id = auth.uid())
    and coins = (select p.coins from public.profiles p where p.id = auth.uid())
    and xp = (select p.xp from public.profiles p where p.id = auth.uid())
    and level = (select p.level from public.profiles p where p.id = auth.uid())
    and suspended = (select p.suspended from public.profiles p where p.id = auth.uid())
  );

-- ---------------------------------------------------------------- Helper Role Checks
create or replace function public.is_staff()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and platform_role in ('moderator', 'admin', 'owner')
  );
$$;

create or replace function public.is_owner()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and platform_role = 'owner'
  );
$$;

-- ---------------------------------------------------------------- Friendships
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_distinct_users check (requester_id <> recipient_id)
);

alter table public.friendships enable row level security;

create policy "Users can view their own friendships"
  on public.friendships for select
  using (auth.uid() = requester_id or auth.uid() = recipient_id);

create policy "Users can create outgoing friend requests"
  on public.friendships for insert
  with check (auth.uid() = requester_id and status = 'pending');

create policy "Recipients can respond to friend requests"
  on public.friendships for update
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id and status in ('accepted', 'declined'));

create policy "Participants can remove friendships"
  on public.friendships for delete
  using (auth.uid() = requester_id or auth.uid() = recipient_id);

-- ---------------------------------------------------------------- Direct & Group Messages
create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  is_group boolean not null default false,
  owner_id uuid references public.profiles(id) on delete set null,
  participant_ids uuid[] not null,
  created_at timestamptz not null default now()
);

alter table public.direct_messages enable row level security;

create policy "Participants can view their direct and group messages"
  on public.direct_messages for select
  using (auth.uid() = any(participant_ids));

create policy "Participants can create direct or group messages"
  on public.direct_messages for insert
  with check (auth.uid() = any(participant_ids));

-- ---------------------------------------------------------------- Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null,
  server_id text,
  thread_parent_id uuid references public.messages(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  reactions jsonb not null default '[]'::jsonb,
  pinned boolean not null default false,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;

create policy "Authenticated users can read non-DM messages or own DMs"
  on public.messages for select
  using (
    server_id is not null
    or exists (
      select 1 from public.direct_messages dm
      where dm.id::text = channel_id and auth.uid() = any(dm.participant_ids)
    )
  );

create policy "Users can post messages as themselves"
  on public.messages for insert
  with check (auth.uid() = author_id);

create policy "Authors can edit own messages"
  on public.messages for update
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

create policy "Authors or staff can delete messages"
  on public.messages for delete
  using (auth.uid() = author_id or public.is_staff());

-- ---------------------------------------------------------------- Shop & Inventory
create table if not exists public.shop_items (
  id text primary key,
  name text not null,
  description text not null,
  category text not null check (category in ('banner', 'frame', 'effect', 'badge', 'nameplate')),
  price_coins integer not null check (price_coins >= 0),
  preview_value text not null,
  accent_color text not null default '#5b73e8',
  available boolean not null default true
);

alter table public.shop_items enable row level security;
create policy "Anyone signed in can browse shop items"
  on public.shop_items for select
  using (auth.role() = 'authenticated');

create table if not exists public.user_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.shop_items(id) on delete cascade,
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.user_inventory enable row level security;
create policy "Users can read their own inventory"
  on public.user_inventory for select
  using (auth.uid() = user_id);
-- Inserts happen strictly through server-side RPC / service-role transaction to protect coin balances.

-- ---------------------------------------------------------------- Quests
create table if not exists public.quests (
  id text primary key,
  title text not null,
  description text not null,
  metric text not null,
  target integer not null check (target > 0),
  reward_xp integer not null check (reward_xp >= 0),
  reward_coins integer not null check (reward_coins >= 0)
);

alter table public.quests enable row level security;
create policy "Anyone signed in can view quests"
  on public.quests for select
  using (auth.role() = 'authenticated');

create table if not exists public.user_quests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  quest_id text not null references public.quests(id) on delete cascade,
  progress integer not null default 0,
  claimed boolean not null default false,
  claimed_at timestamptz,
  primary key (user_id, quest_id)
);

alter table public.user_quests enable row level security;
create policy "Users can read their own quest progress"
  on public.user_quests for select
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  link_channel_id text,
  link_server_id text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
create policy "Users can view and mark their own notifications"
  on public.notifications for select using (auth.uid() = user_id);
create policy "Users can update their own notifications"
  on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- Moderator Applications & Reports
create table if not exists public.moderator_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  motivation text not null,
  experience text not null,
  availability text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  review_note text default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.moderator_applications enable row level security;
create policy "Applicants and staff can view applications"
  on public.moderator_applications for select
  using (auth.uid() = user_id or public.is_staff());
create policy "Users can submit their own moderator application"
  on public.moderator_applications for insert
  with check (auth.uid() = user_id and status = 'pending');
create policy "Only owner can approve or reject applications"
  on public.moderator_applications for update
  using (public.is_owner());

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'message')),
  target_id text not null,
  target_user_id uuid references public.profiles(id) on delete set null,
  channel_id text,
  reason text not null,
  details text default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  resolution_note text default '',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

alter table public.reports enable row level security;
create policy "Reporters and staff can view reports"
  on public.reports for select
  using (auth.uid() = reporter_id or public.is_staff());
create policy "Users can submit reports"
  on public.reports for insert
  with check (auth.uid() = reporter_id and status = 'open');
create policy "Staff can resolve or dismiss reports"
  on public.reports for update
  using (public.is_staff());

-- ---------------------------------------------------------------- Owner Audit Logs
create table if not exists public.owner_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

alter table public.owner_audit_logs enable row level security;
create policy "Only owner can view audit logs"
  on public.owner_audit_logs for select
  using (public.is_owner());

-- Seed initial demonstration cosmetics
insert into public.shop_items (id, name, description, category, price_coins, preview_value, accent_color) values
  ('shop-copper-horizon', 'Copper Horizon', 'Signature sunset banner inspired by Compiwer dusk palettes.', 'banner', 120, '/src/assets/images/banner_copper_dusk_1797713583806.jpg', '#d48255'),
  ('shop-aurora-pulse', 'Aurora Pulse', 'Animated ambient aurora profile effect for your card.', 'effect', 180, 'aurora', '#5b73e8'),
  ('shop-prism-frame', 'Prism Ring', 'Polished iridescent avatar border visible across channels.', 'frame', 150, 'prism', '#3ea37f')
on conflict (id) do nothing;

-- Seed initial quests
insert into public.quests (id, title, description, metric, target, reward_xp, reward_coins) values
  ('quest-first-words', 'First Words', 'Send 3 messages in any community channel.', 'messages_sent', 3, 120, 150),
  ('quest-connect-network', 'Connect the Network', 'Send a friend request or open a direct message.', 'friends_or_dm', 1, 100, 125),
  ('quest-make-it-yours', 'Make It Yours', 'Customize your bio, status, avatar, or theme.', 'profile_updated', 1, 80, 100)
on conflict (id) do nothing;

-- ============================================================================
-- OPERON CONNECT V3 TABLES & ROW LEVEL SECURITY
-- ============================================================================

create table if not exists public.social_posts (
  id text primary key,
  author_id text not null references public.profiles(id) on delete cascade,
  content text not null,
  images jsonb not null default '[]'::jsonb,
  hashtags jsonb not null default '[]'::jsonb,
  visibility text not null default 'public' check (visibility in ('public','followers','community')),
  community_id text,
  likes jsonb not null default '[]'::jsonb,
  comments jsonb not null default '[]'::jsonb,
  scheduled_for timestamptz,
  created_at timestamptz not null default now()
);
alter table public.social_posts enable row level security;
create policy "social_posts_read_public" on public.social_posts
  for select using (visibility = 'public' or author_id = auth.uid()::text);
create policy "social_posts_write_own" on public.social_posts
  for insert with check (author_id = auth.uid()::text);
create policy "social_posts_delete_own" on public.social_posts
  for delete using (author_id = auth.uid()::text);

create table if not exists public.lfg_listings (
  id text primary key,
  creator_id text not null references public.profiles(id) on delete cascade,
  game_title text not null,
  region text not null default 'Global',
  mode text not null default 'Casual',
  summary text not null,
  slots_total int not null default 4 check (slots_total between 2 and 16),
  member_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.lfg_listings enable row level security;
create policy "lfg_read_auth" on public.lfg_listings for select using (auth.role() = 'authenticated');
create policy "lfg_insert_own" on public.lfg_listings for insert with check (creator_id = auth.uid()::text);

create table if not exists public.support_tickets (
  id text primary key,
  user_id text not null references public.profiles(id) on delete cascade,
  subject text not null,
  category text not null default 'other',
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  assigned_to_id text references public.profiles(id),
  replies jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;
create policy "tickets_read_own_or_staff" on public.support_tickets
  for select using (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.platform_role in ('moderator','admin','owner'))
  );
create policy "tickets_insert_own" on public.support_tickets for insert with check (user_id = auth.uid()::text);

create table if not exists public.platform_announcements (
  id text primary key,
  author_id text not null references public.profiles(id),
  title text not null,
  body text not null,
  severity text not null default 'info' check (severity in ('info','update','maintenance')),
  created_at timestamptz not null default now()
);
alter table public.platform_announcements enable row level security;
create policy "announcements_read_all" on public.platform_announcements for select using (true);
create policy "announcements_owner_write" on public.platform_announcements
  for all using (
    exists (select 1 from public.profiles p where p.id = auth.uid()::text and p.platform_role = 'owner')
  );

create table if not exists public.purchase_history (
  id text primary key,
  buyer_id text not null references public.profiles(id),
  recipient_id text not null references public.profiles(id),
  item_id text not null,
  item_name text not null,
  price_coins int not null check (price_coins >= 0),
  is_gift boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.purchase_history enable row level security;
create policy "purchases_read_participant" on public.purchase_history
  for select using (buyer_id = auth.uid()::text or recipient_id = auth.uid()::text);
