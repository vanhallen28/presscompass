import { createAdminClient } from '@/lib/supabase/clients';

// POST /api/sponsor {id, kind: "view" | "click"}: counts one view or click of a sponsor banner (sponsor_count() checks
// that the banner is live). Nothing about the reader is stored. Counts only on Vercel Production and on a local
// production build, so previews and `next dev` on the shared database never change the numbers. Always 204.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor/i;

function countsHere(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.VERCEL_ENV ? env.VERCEL_ENV === 'production' : env.NODE_ENV === 'production';
}

export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (countsHere() && text.length <= 300 && !BOT.test(request.headers.get('user-agent') ?? '')) {
      const data = JSON.parse(text) as { id?: unknown; kind?: unknown };
      if (typeof data.id === 'string' && UUID.test(data.id) && (data.kind === 'view' || data.kind === 'click')) {
        await createAdminClient().rpc('sponsor_count', { p_id: data.id, p_kind: data.kind });
      }
    }
  } catch {
    // Malformed bodies and database hiccups are ignored.
  }
  return new Response(null, { status: 204 });
}
