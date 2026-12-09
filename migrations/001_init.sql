-- Landgrab schema. Lives in its own `lg` schema, which Supabase's REST API
-- doesn't expose, so it can share a Supabase project with other apps.

create table lg.boards (
  puzzle_date date primary key,
  number integer not null unique,
  data jsonb not null,        -- full board including answers (server only)
  public_data jsonb not null, -- what the browser receives
  created_at timestamptz not null default now()
);

create table lg.players (
  id uuid primary key,
  nickname text,
  created_at timestamptz not null default now()
);

create table lg.attempts (
  id bigserial primary key,
  player_id uuid not null references lg.players(id),
  puzzle_date date not null references lg.boards(puzzle_date),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ranked boolean not null default false,
  score integer,
  territory integer,
  answered integer,
  encircled integer,
  landmarks integer,
  correct integer,
  wrong integer,
  complete boolean not null default false,
  claims smallint[],
  moves jsonb,
  misses jsonb,
  unique (player_id, puzzle_date)
);

create index attempts_board_rank on lg.attempts (puzzle_date, ranked, score desc);

alter table lg.boards enable row level security;
alter table lg.players enable row level security;
alter table lg.attempts enable row level security;
