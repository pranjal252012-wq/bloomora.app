create table user_data (user_id uuid primary key references auth.users on delete cascade, data jsonb not null, stamp bigint not null);
alter table user_data enable row level security;
create policy own_rows on user_data for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table ai_usage (user_id uuid references auth.users on delete cascade, day date, n int not null, primary key (user_id, day));
alter table ai_usage enable row level security;
create function use_ai() returns boolean language sql security definer set search_path = public as $$
  insert into ai_usage values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set n = ai_usage.n + 1
  returning n <= 40;
$$;
