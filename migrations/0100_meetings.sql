-- A council, board or commission that a newsroom follows.
create table body (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  place text not null default '',
  members text not null default '[]',
  watch text not null default '[]',
  money_over integer not null default 10000,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index body_workspace on body (workspace_id, name);

create table meeting (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  body_id text not null references body(id) on delete cascade,
  held_on text not null,
  title text not null,
  link text not null default '',
  -- 'audio' when we wrote down the speech ourselves, 'text' when captions or a transcript came in.
  source text not null default 'audio',
  audio_id text,
  audio_type text not null default '',
  -- waiting, listening, ready, failed
  state text not null default 'waiting',
  progress real not null default 0,
  problem text not null default '',
  tries integer not null default 0,
  seconds real not null default 0,
  agenda text not null default '[]',
  added_by text not null default '',
  -- What readers of the public record told the newsroom: [{at, item, text}]
  told text not null default '[]',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index meeting_workspace on meeting (workspace_id, held_on);
create index meeting_state on meeting (state, created_at);

-- Kept apart from the meeting because it is long. `heard` is what the machine wrote and never changes.
create table transcript (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meeting_id text not null references meeting(id) on delete cascade,
  heard text not null,
  -- What a person corrected, by the number of the first word of the line.
  fixes text not null default '{}',
  -- The words in small letters with one space between them, for searching.
  plain text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index transcript_meeting on transcript (meeting_id);

-- Something the meeting did, or something said that the editor asked to hear about.
create table item (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meeting_id text not null references meeting(id) on delete cascade,
  -- vote, money, watch
  kind text not null,
  at real not null,
  until real not null,
  title text not null,
  mover text not null default '',
  seconder text not null default '',
  -- passed, failed, tabled, withdrawn, died, unclear
  outcome text not null default 'unclear',
  yes integer, no integer, abstain integer,
  method text not null default '',
  votes text not null default '[]',
  amount text not null default '',
  agenda_item text not null default '',
  words text not null default '[]',
  unsure text not null default '[]',
  -- found, checked, dropped
  state text not null default 'found',
  by_machine integer not null default 1,
  first text,
  checked_by text not null default '',
  checked_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index item_meeting on item (workspace_id, meeting_id, at);

create table story (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meeting_id text not null references meeting(id) on delete cascade,
  headline text not null default '',
  parts text not null default '[]',
  -- draft, ready
  state text not null default 'draft',
  ready_by text not null default '',
  ready_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index story_meeting on story (meeting_id);

-- A mistake found after a story was marked ready.
create table correction (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meeting_id text not null references meeting(id) on delete cascade,
  item_id text,
  was text not null,
  is_now text not null,
  notice text not null,
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index correction_meeting on correction (workspace_id, meeting_id, created_at);

-- Seconds of recordings written down, kept after a meeting is deleted, so a plan's hours can't be used twice.
create table heard (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  seconds real not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index heard_workspace on heard (workspace_id, created_at);
