-- One invoice per payment, numbered in order. What it says (customer, plan, amount, date) is copied in when it is
-- issued, so an invoice never changes afterwards. Written only by the server.
create sequence if not exists public.invoice_number_seq;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('public.invoice_number_seq'),
  -- What was paid: "payment:<purchase_payments id>", or "plan:<purchases id>" for a first payment made before
  -- payments were recorded one by one. Unique, so a payment never gets two invoices.
  source_key text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  purchase_id uuid references public.purchases(id) on delete set null,
  customer_email text,
  plan_id text not null,
  billing_type text not null,
  -- "first", "renewal" or "one_time".
  payment_kind text not null,
  gateway text not null,
  gateway_payment_id text,
  -- In the smallest unit (paise, cents), like purchases.amount.
  amount integer not null check (amount >= 0),
  currency text not null,
  paid_at timestamptz not null,
  issued_at timestamptz not null default now(),
  -- When it was last emailed to the customer; null if never.
  sent_at timestamptz
);

alter sequence public.invoice_number_seq owned by public.invoices.number;

create index invoices_user_idx on public.invoices (user_id, paid_at desc);

alter table public.invoices enable row level security;
revoke all on table public.invoices from anon, authenticated;
revoke all on sequence public.invoice_number_seq from anon, authenticated;
