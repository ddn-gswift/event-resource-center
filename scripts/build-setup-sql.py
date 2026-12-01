"""Writes supabase/setup.sql: schema.sql plus the sample data and a first sign-in link."""
import json, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
seed = json.loads(subprocess.check_output(["npx", "-y", "tsx", "scripts/seed-json.ts"], cwd=root))
seed["log_entries"] = seed.pop("log")
blob = json.dumps(seed, separators=(",", ":"))
assert "$seed$" not in blob
out = (root / "supabase/schema.sql").read_text() + f"""
-- Sample data -----------------------------------------------------------------

delete from public.demo_seed;
insert into public.demo_seed (collection, id, data)
select c.key, r->>'id', r
from jsonb_each($seed${blob}$seed$::jsonb) c, jsonb_array_elements(c.value) r;

-- Load it into the tables (same as Reset demo data).
do $$
declare t text;
begin
  perform set_config('erc.resetting', 'on', true);
  foreach t in array array['events','activities','experiences','participants','sessions','packages','sponsorships','deliverables','log_entries'] loop
    execute format('delete from public.%I where true', t);
    execute format('insert into public.%I (id, data) select id, data from public.demo_seed where collection = %L', t, t);
  end loop;
end $$;

-- Your first sign-in link, as Alex Morgan (Head of Brand, super admin).
insert into public.access_links (participant_id)
select 'p_admin_brand' where not exists (select 1 from public.access_links where participant_id = 'p_admin_brand');

select 'https://ddn-gswift.github.io/event-resource-center/auth/?token=' || token as your_sign_in_link
from public.access_links where participant_id = 'p_admin_brand' order by created_at limit 1;
"""
(root / "supabase/setup.sql").write_text(out)
print(len(out))
