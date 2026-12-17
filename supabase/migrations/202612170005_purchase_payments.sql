-- Every payment the payment webhooks report: the first one and each renewal, one row each. Written only by the server.
-- The gateway's own payment id is unique, so a webhook delivered twice is recorded once.
create table public.purchase_payments (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  gateway text not null,
  gateway_payment_id text not null,
  -- In the smallest unit (paise, cents), like purchases.amount.
  amount integer not null check (amount >= 0),
  currency text not null,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (gateway, gateway_payment_id)
);

create index purchase_payments_purchase_idx on public.purchase_payments (purchase_id, paid_at);
create index purchase_payments_user_idx on public.purchase_payments (user_id);

alter table public.purchase_payments enable row level security;
revoke all on table public.purchase_payments from anon, authenticated;
