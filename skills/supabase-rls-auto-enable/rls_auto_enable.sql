-- public 에 새 표가 생기면 그 자리에서 RLS(행 단위 접근 제한)를 켠다.
-- 여러 번 실행해도 안전하다. 기존 표는 바꾸지 않는다.
create schema if not exists rls_guard;
revoke all on schema rls_guard from public;

create or replace function rls_guard.rls_auto_enable()
returns event_trigger language plpgsql set search_path = pg_catalog as $$
declare r record;
begin
  for r in select * from pg_event_trigger_ddl_commands()
           where object_type = 'table' and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', r.object_identity);
  end loop;
end $$;
revoke all on function rls_guard.rls_auto_enable() from public;

do $$ begin
  if not exists (select 1 from pg_event_trigger where evtname = 'rls_auto_enable') then
    create event trigger rls_auto_enable on ddl_command_end
      when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      execute function rls_guard.rls_auto_enable();
  end if;
end $$;

-- 이미 있는 표 중 잠기지 않은 것 보기 (바꾸지 않음)
select c.relname as "잠기지 않은 표" from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
order by 1;

-- 끄기: alter event trigger rls_auto_enable disable;
