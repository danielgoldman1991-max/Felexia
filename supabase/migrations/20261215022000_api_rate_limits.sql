-- Fixed-window rate limit for server routes and actions.
-- Only the service role may consume a bucket. The key is a route name plus
-- a hash of the client address or account, not a raw address.
--
-- Rows for a bucket older than two days are deleted on the next hit of that
-- same bucket (a few index rows, not a full-table lock).
--
-- Lock impact: new empty table. The upsert locks one counter row for the
-- duration of the statement.

create table if not exists public.api_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hit_count integer not null,
  primary key (bucket, window_start)
);

comment on table public.api_rate_limits is
  'Fixed-window counters. Each bucket drops its own rows older than 2 days on the next hit. Keys must not contain raw IP addresses or emails.';

alter table public.api_rate_limits enable row level security;

revoke all on table public.api_rate_limits from public, anon, authenticated;

create or replace function public.consume_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text := coalesce(
    nullif(auth.role(), ''),
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), ''),
    ''
  );
  bucket_window timestamptz;
  next_count integer;
begin
  if caller_role <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_bucket is null or char_length(p_bucket) < 1 or char_length(p_bucket) > 200
     or p_limit < 1 or p_limit > 100000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit' using errcode = '22023';
  end if;

  bucket_window := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits as limits (bucket, window_start, hit_count)
  values (p_bucket, bucket_window, 1)
  on conflict (bucket, window_start)
  do update set hit_count = limits.hit_count + 1
  returning hit_count into next_count;

  delete from public.api_rate_limits expired
  where expired.bucket = p_bucket
    and expired.window_start < bucket_window - interval '2 days';

  return jsonb_build_object(
    'allowed', next_count <= p_limit,
    'remaining', greatest(p_limit - next_count, 0),
    'retry_after', greatest(
      1,
      ceil(extract(epoch from (bucket_window + make_interval(secs => p_window_seconds) - clock_timestamp())))
    )
  );
end
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
