-- Add project tracking to focus sessions.
alter table public.tb_focus_sessions add column if not exists project_id uuid;

do $$ begin
 if not exists (select 1 from pg_constraint where conname = 'tb_focus_project_fk') then
  alter table public.tb_focus_sessions add constraint tb_focus_project_fk
   foreign key (project_id, user_id) references public.tb_projects(id, user_id) on delete set null (project_id);
 end if;
end $$;

create index if not exists tb_focus_project on public.tb_focus_sessions(project_id);
