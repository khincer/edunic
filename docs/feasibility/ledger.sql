-- Run only in the dedicated, disposable edunic_spike database.
create table if not exists feasibility_delivery (
  id text primary key,
  generation integer not null default 0,
  lease_until timestamptz not null default '-infinity',
  done boolean not null default false
);
