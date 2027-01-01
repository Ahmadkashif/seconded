-- The day that readers see beside a correction. It is saved, so a new time zone doesn't move it.
alter table correction add column printed_on text;
update correction set printed_on = substr(created_at, 1, 10);
