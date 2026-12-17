-- Additive project metadata. Existing projects keep their IDs and data.
alter table public.tb_projects
 add column if not exists start_date date,
 add column if not exists priority text not null default 'mid',
 add column if not exists icon text not null default 'folder';

do $$ begin
 if not exists (select 1 from pg_constraint where conname = 'tb_projects_priority_chk' and conrelid = 'public.tb_projects'::regclass) then
  alter table public.tb_projects add constraint tb_projects_priority_chk check (priority in ('low','mid','high'));
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_projects_icon_chk' and conrelid = 'public.tb_projects'::regclass) then
  alter table public.tb_projects add constraint tb_projects_icon_chk check (icon in ('folder','briefcase','book','rocket','target','heart'));
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_projects_dates_chk' and conrelid = 'public.tb_projects'::regclass) then
  alter table public.tb_projects add constraint tb_projects_dates_chk check (start_date is null or deadline is null or start_date <= deadline);
 end if;
end $$;
