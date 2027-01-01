-- When a meeting's story was first marked ready. It stays when the story goes back to draft, so only an owner can delete what was printed from.
alter table meeting add column finished_at text;

-- Every version that a person marked ready, as it was then. Nothing in the app changes or removes one on its own.
create table issued (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meeting_id text not null references meeting(id) on delete cascade,
  headline text not null,
  parts text not null,
  -- The whole story in plain text, with its quotes. Empty for a version that was ready before this table existed.
  words text not null default '',
  ready_by text not null,
  ready_at text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index issued_meeting on issued (workspace_id, meeting_id, ready_at);

insert into issued (id, workspace_id, meeting_id, headline, parts, ready_by, ready_at)
  select lower(hex(randomblob(16))), workspace_id, meeting_id, headline, parts, ready_by, coalesce(ready_at, updated_at) from story where state = 'ready';
update meeting set finished_at = (select i.ready_at from issued i where i.meeting_id = meeting.id);
-- Back in draft now: a correction is only ever written about a ready story, and the history knows the rest by headline or title.
-- Two meetings can share a title. Then both are marked, because a mark too many only means asking an owner.
update meeting set finished_at = coalesce(
  (select min(c.created_at) from correction c where c.meeting_id = meeting.id),
  (select min(a.at) from audit a where a.workspace_id = meeting.workspace_id and a.at >= meeting.created_at
    and ((a.action = 'story.reopened' and a.subject = meeting.title) or (a.action = 'story.ready' and a.subject = (select s.headline from story s where s.meeting_id = meeting.id))))
) where finished_at is null;

-- The database does both, so no way of marking a story ready can forget them.
create trigger story_ready after update of state on story when new.state = 'ready' and old.state <> 'ready'
begin
  update meeting set finished_at = coalesce(new.ready_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.meeting_id and finished_at is null;
  insert into issued (id, workspace_id, meeting_id, headline, parts, ready_by, ready_at)
    values (lower(hex(randomblob(16))), new.workspace_id, new.meeting_id, new.headline, new.parts, new.ready_by, coalesce(new.ready_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')));
end;
create trigger story_added_ready after insert on story when new.state = 'ready'
begin
  update meeting set finished_at = coalesce(new.ready_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.meeting_id and finished_at is null;
  insert into issued (id, workspace_id, meeting_id, headline, parts, ready_by, ready_at)
    values (lower(hex(randomblob(16))), new.workspace_id, new.meeting_id, new.headline, new.parts, new.ready_by, coalesce(new.ready_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')));
end;
