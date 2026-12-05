begin;

create table if not exists public.store_visits (
  day date not null,
  visitor uuid not null,
  source text not null check (length(source) between 1 and 40),
  medium text not null check (length(medium) <= 40),
  campaign text not null check (length(campaign) <= 80),
  primary key (day, visitor, source, medium, campaign)
);

alter table public.store_visits enable row level security;
revoke all on public.store_visits from public, anon, authenticated;
grant select, insert, update on public.store_visits to service_role;

create index if not exists store_orders_report_created_at on public.store_orders (created_at);

create or replace function public.store_traffic_report(from_day date, to_day date)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  with paid_media as (
    select array['cpc', 'ppc', 'cpm', 'paid', 'paid_social', 'paid_search', 'paid_display', 'display'] as items
  ),
  visits as (
    select v.visitor, v.source, v.medium, v.campaign
    from public.store_visits v
    where v.day between from_day and to_day
  ),
  orders as (
    select
      coalesce(o.details #>> '{traffic,source}', 'unattributed') as source,
      coalesce(o.details #>> '{traffic,medium}', '') as medium,
      coalesce(o.details #>> '{traffic,campaign}', '') as campaign,
      o.details #>> '{payment,method}' as method,
      o.details #>> '{payment,status}' as payment
    from public.store_orders o
    where o.created_at >= (from_day::timestamp at time zone 'Asia/Kolkata')
      and o.created_at < ((to_day + 1)::timestamp at time zone 'Asia/Kolkata')
      and o.details ->> 'status' <> 'Cancelled'
  ),
  visits_by_campaign as (
    select source, medium, campaign, count(distinct visitor) as visitors
    from visits group by source, medium, campaign
  ),
  orders_by_campaign as (
    select source, medium, campaign,
      count(*) filter (where method = 'cod' or payment = 'paid') as placed,
      count(*) filter (where payment in ('paid', 'cod_collected')) as purchases,
      count(*) filter (where method = 'cod' and payment = 'cod_pending') as cod_pending,
      count(*) filter (where method = 'razorpay' and payment = 'awaiting_payment') as awaiting
    from orders group by source, medium, campaign
  ),
  combined as (
    select source, medium, campaign,
      coalesce(v.visitors, 0) as visitors,
      coalesce(o.placed, 0) as placed,
      coalesce(o.purchases, 0) as purchases,
      coalesce(o.cod_pending, 0) as cod_pending,
      coalesce(o.awaiting, 0) as awaiting
    from visits_by_campaign v full join orders_by_campaign o using (source, medium, campaign)
  )
  select jsonb_build_object(
    'trackingSince', (select min(day) from public.store_visits),
    'visitors', (select count(distinct visitor) from visits),
    'paidVisitors', (select count(distinct visitor) from visits, paid_media where medium = any(items)),
    'paidPurchases', coalesce((select sum(purchases) from combined, paid_media where medium = any(items)), 0),
    'placed', coalesce((select sum(placed) from combined), 0),
    'purchases', coalesce((select sum(purchases) from combined), 0),
    'cod_pending', coalesce((select sum(cod_pending) from combined), 0),
    'awaiting', coalesce((select sum(awaiting) from combined), 0),
    'campaigns', coalesce((select jsonb_agg(to_jsonb(c) order by visitors desc, purchases desc, source, medium, campaign) from combined c), '[]'::jsonb)
  );
$$;

revoke all on function public.store_traffic_report(date, date) from public, anon, authenticated;
grant execute on function public.store_traffic_report(date, date) to service_role;

commit;
