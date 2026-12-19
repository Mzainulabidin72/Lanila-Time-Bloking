-- Archive state is additive; existing routines remain visible and unchanged.
alter table public.tb_routines
 add column if not exists archived boolean not null default false;
