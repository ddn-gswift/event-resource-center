// Prints the sample data as JSON, for supabase/setup.sql.
import { buildSeed } from "../src/lib/seed";
const { version: _v, links: _l, ...rest } = buildSeed() as unknown as Record<string, unknown>;
void _v; void _l;
process.stdout.write(JSON.stringify(rest));
