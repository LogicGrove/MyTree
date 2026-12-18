begin;

create schema mytree_private;
revoke all on schema mytree_private from public;

create table mytree_private.trees (
  code text primary key,
  key_hash bytea not null,
  name text not null,
  zone text not null,
  opens_at timestamptz not null,
  design smallint not null check (design between 0 and 35)
);
create table mytree_private.messages (
  id uuid primary key default gen_random_uuid(),
  tree_code text not null references mytree_private.trees(code) on delete cascade,
  sent_at timestamptz not null default clock_timestamp(),
  author text not null,
  message text not null,
  color text not null
);
create index on mytree_private.messages (tree_code, sent_at);
alter table mytree_private.trees enable row level security;
alter table mytree_private.messages enable row level security;

create function mytree_private.opening(created timestamptz, zone text)
returns timestamptz language sql stable set search_path = '' as $$
  select make_timestamptz(
    extract(year from local_date)::int + case when to_char(local_date, 'MMDD') > '1225' then 1 else 0 end,
    12, 25, 0, 0, 0, zone
  ) from (select (created at time zone zone)::date as local_date) d
$$;

-- Only this RPC is exposed. Check the bearer secret before any private action.
create function public.mytree(operation text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t mytree_private.trees;
  secret text := payload->>'key';
  person text := btrim(payload->>'author');
  body text := btrim(payload->>'message');
  shade text := payload->>'color';
  result jsonb;
begin
  if operation = 'create' then
    if coalesce(payload->>'design', '0') !~ '^([0-9]|[12][0-9]|3[0-5])$'
    then raise exception 'invalid'; end if;
    t.design := coalesce(payload->>'design', '0')::smallint;
    t.name := btrim(payload->>'name');
    t.zone := payload->>'zone';
    if t.name is null or t.name !~ '[^[:space:]]' or length(t.name) > 32
       or not exists (select from pg_catalog.pg_timezone_names where name = t.zone)
    then raise exception 'invalid'; end if;
    t.code := upper(left(replace(gen_random_uuid()::text, '-', ''), 12));
    secret := gen_random_uuid()::text;
    t.key_hash := sha256(convert_to(secret, 'UTF8'));
    t.opens_at := mytree_private.opening(statement_timestamp(), t.zone);
    insert into mytree_private.trees select t.*;
    return jsonb_build_object('code', t.code, 'key', secret);
  end if;

  select * into t from mytree_private.trees where code = payload->>'code';
  if not found then raise exception 'missing'; end if;

  if operation = 'send' then
    if person is null or person !~ '[^[:space:]]' or length(person) > 32
       or body is null or body !~ '[^[:space:]]' or length(body) > 600
       or shade is null or shade not in ('ruby', 'gold', 'ice', 'rose')
    then raise exception 'invalid'; end if;
    insert into mytree_private.messages(tree_code, author, message, color)
      values (t.code, person, body, shade);
    return 'true';
  end if;

  if operation is distinct from 'view' or payload ? 'key' then
    if sha256(convert_to(secret, 'UTF8')) is distinct from t.key_hash
    then raise exception 'denied'; end if;
  end if;

  case operation
    when 'view' then
      select jsonb_agg(jsonb_build_object('id', id, 'color', color) order by sent_at, id)
        into result from mytree_private.messages where tree_code = t.code;
      return jsonb_build_object(
        'name', t.name, 'design', t.design, 'zone', t.zone, 'opensAt', t.opens_at,
        'open', statement_timestamp() >= t.opens_at, 'items', coalesce(result, '[]')
      );
    when 'read' then
      if statement_timestamp() < t.opens_at then raise exception 'locked'; end if;
      select jsonb_build_object('author', author, 'message', message) into result
        from mytree_private.messages where tree_code = t.code and id = (payload->>'id')::uuid;
      if not found then raise exception 'missing'; end if;
      return result;
    when 'remove' then
      delete from mytree_private.messages where tree_code = t.code and id = (payload->>'id')::uuid;
      if not found then raise exception 'missing'; end if;
    when 'delete' then
      delete from mytree_private.trees where code = t.code;
    else raise exception 'invalid';
  end case;
  return 'true';
end;
$$;

revoke all on function public.mytree(text,jsonb) from public;
commit;
