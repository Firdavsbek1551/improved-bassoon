-- NOVA: birinchi sxema (PostgreSQL 15+). Prototip serveri hali bunga ULANMAGAN; sxema testda haqiqiy Postgres dvigatelida (pglite) sinaladi.
-- Tamoyil: qiymatga ega har bir o'zgarish (tanga, buyum, uy) faqat serverdagi funksiya orqali va idempotent kalit bilan o'tadi.
create table accounts (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), locale text not null default 'uz' check (locale in ('uz','en')),
  age_band text not null default 'unknown' check (age_band in ('unknown','under13','13to17','adult')),
  chat_level text not null default 'presets' check (chat_level in ('presets','friends','everyone')), banned_until timestamptz,
  check (age_band <> 'under13' or chat_level <> 'everyone')
);
create table auth_identities (provider text not null, subject text not null, account_id uuid not null references accounts on delete cascade, primary key (provider, subject));
create index on auth_identities (account_id);
create table characters (
  id uuid primary key default gen_random_uuid(), account_id uuid not null references accounts on delete cascade, name text not null check (char_length(name) between 2 and 16), look jsonb not null,
  region text not null default 'nova_city', x real not null default 0, z real not null default 40, yaw real not null default 0, playtime_s bigint not null default 0 check (playtime_s >= 0),
  reputation int not null default 0 check (reputation between -1000 and 1000), created_at timestamptz not null default now(), last_seen timestamptz
);
create unique index characters_name_ci on characters (lower(name)); create index on characters (account_id);

-- pul: qoldiq + o'zgarmas daftar
create table wallets (character_id uuid not null references characters on delete cascade, currency text not null check (currency in ('coins','shards')), balance bigint not null default 0 check (balance >= 0), primary key (character_id, currency));
create table ledger (
  id bigint generated always as identity primary key, character_id uuid not null references characters on delete cascade, currency text not null, delta bigint not null check (delta <> 0), balance_after bigint not null check (balance_after >= 0),
  reason text not null, idem_key text not null unique, at timestamptz not null default now()
);
create index on ledger (character_id, id desc);

create table item_defs (id text primary key, kind text not null check (kind in ('furniture','clothing','weapon','material','consumable','gift','keepsake')), rarity smallint not null default 1 check (rarity between 1 and 5), max_stack int not null default 1 check (max_stack > 0), tradable boolean not null default false, price bigint check (price > 0));
create table items (id uuid primary key default gen_random_uuid(), character_id uuid not null references characters on delete cascade, def_id text not null references item_defs, qty int not null default 1 check (qty > 0), bound boolean not null default true, data jsonb not null default '{}', source text not null, idem_key text not null unique, at timestamptz not null default now());
create index on items (character_id, def_id);

create table property_defs (id text primary key, region text not null, kind text not null, price bigint not null check (price > 0), furniture_cap int not null check (furniture_cap between 1 and 500));
create table properties (id uuid primary key default gen_random_uuid(), def_id text not null references property_defs, owner_id uuid not null references characters on delete cascade, access text not null default 'friends' check (access in ('private','friends','party','public')), bought_at timestamptz not null default now(), unique (owner_id, def_id));
create table placements (id uuid primary key default gen_random_uuid(), property_id uuid not null references properties on delete cascade, item_id uuid not null unique references items on delete cascade, room smallint not null default 0, x real not null, y real not null, z real not null, yaw real not null default 0);
create index on placements (property_id);
create table vehicles (id uuid primary key default gen_random_uuid(), owner_id uuid not null references characters on delete cascade, model text not null, paint text not null default '#ffffff' check (paint ~ '^#[0-9a-f]{6}$'), bought_at timestamptz not null default now());
create index on vehicles (owner_id);

-- ijtimoiy qatlam va xavfsizlik
create table friendships (a uuid not null references characters on delete cascade, b uuid not null references characters on delete cascade, status text not null check (status in ('pending','accepted')), requested_by uuid not null, at timestamptz not null default now(), primary key (a, b), check (a < b), check (requested_by in (a, b)));
create index on friendships (b);
create table blocks (blocker uuid not null references accounts on delete cascade, blocked uuid not null references accounts on delete cascade, at timestamptz not null default now(), primary key (blocker, blocked), check (blocker <> blocked));
create table reports (id bigint generated always as identity primary key, reporter uuid references accounts on delete set null, target uuid references accounts on delete set null, category text not null check (category in ('harassment','cheating','name','spam','safety','other')), note text check (char_length(note) <= 500), evidence jsonb not null default '{}', status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')), at timestamptz not null default now());
create index on reports (at) where status = 'open';

create table discoveries (character_id uuid not null references characters on delete cascade, landmark text not null, at timestamptz not null default now(), primary key (character_id, landmark));
create table achievements (character_id uuid not null references characters on delete cascade, id text not null, progress int not null default 0 check (progress >= 0), done_at timestamptz, primary key (character_id, id));

-- jang mukofoti: bitta uchrashuv uchun bitta o'yinchi faqat bir marta oladi
create table loot_claims (encounter_id text not null, character_id uuid not null references characters on delete cascade, shards int not null check (shards >= 0), at timestamptz not null default now(), primary key (encounter_id, character_id));
create index on loot_claims (character_id);

-- gildiya va hudud
create table guilds (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 3 and 24), created_at timestamptz not null default now());
create unique index guilds_name_ci on guilds (lower(name));
create table guild_members (character_id uuid primary key references characters on delete cascade, guild_id uuid not null references guilds on delete cascade, role text not null default 'member' check (role in ('leader','officer','member')), joined_at timestamptz not null default now());
create index on guild_members (guild_id); create unique index one_leader on guild_members (guild_id) where role = 'leader';
create table territories (id text primary key, region text not null, guild_id uuid references guilds on delete set null, held_until timestamptz, window_start time not null, window_minutes int not null default 60 check (window_minutes between 15 and 120));
create index on territories (guild_id);

-- PvP: himoya qoidalari va suiiste'mol tahlili uchun iz
create table pvp_kills (id bigint generated always as identity primary key, killer uuid references characters on delete set null, victim uuid references characters on delete set null, zone text not null check (zone in ('open','warzone','duel')), killer_power int not null, victim_power int not null, fair boolean not null, at timestamptz not null default now(), check (killer is distinct from victim));
create index on pvp_kills (killer, victim, at desc); create index on pvp_kills (victim, at desc);
create table bounties (id bigint generated always as identity primary key, target uuid not null references characters on delete cascade, shards int not null check (shards > 0), expires_at timestamptz not null, claimed_by uuid references characters on delete set null, claimed_at timestamptz);
create unique index one_open_bounty on bounties (target) where claimed_at is null;

-- Pulning yagona eshigi. Bir xil kalit ikkinchi marta kelsa hech narsa o'zgarmaydi; qoldiq manfiy bo'la olmaydi.
create function wallet_apply(p_char uuid, p_cur text, p_delta bigint, p_reason text, p_key text) returns bigint language plpgsql as $$
declare b bigint; prev ledger%rowtype;
begin
  insert into wallets (character_id, currency) values (p_char, p_cur) on conflict do nothing;
  select balance into b from wallets where character_id = p_char and currency = p_cur for update;
  select * into prev from ledger where idem_key = p_key;
  if found then
    if prev.character_id <> p_char or prev.currency <> p_cur or prev.delta <> p_delta then raise exception 'idempotency key reused'; end if;
    return prev.balance_after;
  end if;
  if b + p_delta < 0 then raise exception 'insufficient funds' using errcode = 'check_violation'; end if;
  update wallets set balance = b + p_delta where character_id = p_char and currency = p_cur;
  insert into ledger (character_id, currency, delta, balance_after, reason, idem_key) values (p_char, p_cur, p_delta, b + p_delta, p_reason, p_key);
  return b + p_delta;
end $$;
create function claim_loot(p_enc text, p_char uuid, p_shards int) returns boolean language plpgsql as $$
begin
  insert into loot_claims values (p_enc, p_char, p_shards) on conflict do nothing; if not found then return false; end if;
  if p_shards > 0 then perform wallet_apply(p_char, 'shards', p_shards, 'loot', 'loot:' || p_enc || ':' || p_char); end if; return true;
end $$;
create function buy_property(p_char uuid, p_def text) returns uuid language plpgsql as $$
declare c bigint; r uuid;
begin
  select price into c from property_defs where id = p_def; if not found then raise exception 'unknown property'; end if;
  insert into properties (def_id, owner_id) values (p_def, p_char) returning id into r;
  perform wallet_apply(p_char, 'coins', -c, 'property', 'prop:' || r); return r;
end $$;
