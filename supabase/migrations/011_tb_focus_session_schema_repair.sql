-- Align existing focus-session tables with the columns used by the app.
-- All changes are additive; existing session rows and IDs are preserved.
alter table public.tb_focus_sessions
 add column if not exists session_type text not null default 'focus',
 add column if not exists status text not null default 'completed',
 add column if not exists planned_seconds int,
 add column if not exists actual_seconds int,
 add column if not exists started_at timestamptz,
 add column if not exists objective text,
 add column if not exists task_id uuid,
 add column if not exists project_id uuid;

do $$ begin
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_session_type_chk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_session_type_chk
   check (session_type in ('focus','short_break','long_break'));
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_session_status_chk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_session_status_chk
   check (status in ('completed','interrupted'));
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_planned_seconds_chk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_planned_seconds_chk
   check (planned_seconds is null or planned_seconds > 0);
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_actual_seconds_chk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_actual_seconds_chk
   check (actual_seconds is null or actual_seconds >= 0);
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_task_fk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_task_fk
   foreign key (task_id, user_id) references public.tb_tasks(id, user_id) on delete set null (task_id);
 end if;
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_project_fk' and conrelid = 'public.tb_focus_sessions'::regclass) then
  alter table public.tb_focus_sessions add constraint tb_focus_project_fk
   foreign key (project_id, user_id) references public.tb_projects(id, user_id) on delete set null (project_id);
 end if;
end $$;

create index if not exists tb_focus_user_ended on public.tb_focus_sessions(user_id, ended_at);
create index if not exists tb_focus_task on public.tb_focus_sessions(task_id);
create index if not exists tb_focus_project on public.tb_focus_sessions(project_id);

alter table public.tb_focus_sessions enable row level security;
drop policy if exists tb_focus_sessions_own on public.tb_focus_sessions;
create policy tb_focus_sessions_own on public.tb_focus_sessions
 for all to authenticated
 using (user_id = (select auth.uid()))
 with check (user_id = (select auth.uid()));
revoke all on public.tb_focus_sessions from anon;
grant select, insert, update, delete on public.tb_focus_sessions to authenticated;
