-- Answers approved in /admin, merged into prompts for future boards.
create table lg.extra_answers (
  prompt_id text not null,
  answer text not null,
  alias_of text,
  created_at timestamptz not null default now(),
  primary key (prompt_id, answer)
);

-- Rejected answers that have been reviewed (accepted or dismissed).
create table lg.miss_reviews (
  prompt_id text not null,
  norm text not null,
  verdict text not null,
  created_at timestamptz not null default now(),
  primary key (prompt_id, norm)
);

alter table lg.extra_answers enable row level security;
alter table lg.miss_reviews enable row level security;
