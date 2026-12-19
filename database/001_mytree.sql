begin;

create schema mytree_private;


create table mytree_private.trees (
  code text primary key,
  key_hash bytea not null,
  public_key text not null,
  handle text unique,
  proof_hash bytea,
  wrapped text,
  name text not null,
  zone text not null,
  opens_at timestamptz not null,
  design smallint not null check (design between 0 and 35)
);
create table mytree_private.messages (
  id uuid primary key default gen_random_uuid(),
  tree_code text not null references mytree_private.trees(code) on delete cascade,
  sent_at timestamptz not null default clock_timestamp(),
  envelope text not null,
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

-- Keep both the routine and its tables in a non-public schema. No privileged
-- SECURITY DEFINER function is available to other database roles.
create function mytree_private.mytree(operation text, payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  t mytree_private.trees;
  secret text := payload->>'key';
  envelope_text text := payload->>'envelope';
  login_name text := payload->>'handle';
  proof text := payload->>'proof';
  shade text := payload->>'color';
  result jsonb;
begin
  if operation = 'login' then
    select * into t from mytree_private.trees where handle=login_name;
    if not found or proof is null or t.proof_hash is null or
      sha256(convert_to(proof,'UTF8')) is distinct from t.proof_hash
    then raise exception 'credentials'; end if;
    return jsonb_build_object('code',t.code,'wrapped',t.wrapped);
  end if;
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
    t.public_key := payload->>'publicKey';
    if secret is null or secret !~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
      or t.public_key is null or t.public_key !~ '^[a-zA-Z0-9_-]{43}[.][a-zA-Z0-9_-]{43}$'
    then raise exception 'invalid'; end if;
    if login_name is not null then
      if login_name !~ '^[a-z0-9_]{3,24}$' or proof is null or proof !~ '^[a-zA-Z0-9_-]{43}$'
        or coalesce(length(payload->>'wrapped'),0) not between 100 and 800
      then raise exception 'invalid'; end if;
      t.handle := login_name;
      t.proof_hash := sha256(convert_to(proof, 'UTF8'));
      t.wrapped := payload->>'wrapped';
    end if;
    t.key_hash := sha256(convert_to(secret, 'UTF8'));
    t.opens_at := mytree_private.opening(statement_timestamp(), t.zone);
    insert into mytree_private.trees select t.* on conflict (handle) do nothing;
    if not found then raise exception 'taken'; end if;
    return jsonb_build_object('code', t.code);
  end if;

  select * into t from mytree_private.trees where code = payload->>'code';
  if not found then raise exception 'missing'; end if;

  if operation = 'send' then
    if envelope_text is null or length(envelope_text) not between 200 and 6000
       or envelope_text !~ '^[a-zA-Z0-9_-]+[.][.][a-zA-Z0-9_-]{16}[.][a-zA-Z0-9_-]+[.][a-zA-Z0-9_-]{22}$'
       or shade is null or shade not in ('ruby', 'gold', 'ice', 'rose')
    then raise exception 'invalid'; end if;
    perform 1 from mytree_private.trees where code=t.code for update;
    if (select count(*) from mytree_private.messages where tree_code=t.code) >= 240
      then raise exception 'full'; end if;
    if (select count(*) from mytree_private.messages where tree_code=t.code
        and sent_at > clock_timestamp() - interval '1 minute') >= 20
      then raise exception 'rate'; end if;
    insert into mytree_private.messages(tree_code, envelope, color)
      values (t.code, envelope_text, shade);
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
        'name', t.name, 'publicKey', t.public_key, 'design', t.design, 'zone', t.zone, 'opensAt', t.opens_at,
        'open', statement_timestamp() >= t.opens_at, 'items', coalesce(result, '[]')
      );
    when 'read' then
      if statement_timestamp() < t.opens_at then raise exception 'locked'; end if;
      select jsonb_build_object('envelope', envelope) into result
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

commit;
