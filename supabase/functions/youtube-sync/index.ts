// Supabase Edge Function: youtube-sync
//
// Free channel sync with NO YouTube API key: it reads the channel's public
// RSS feed (https://www.youtube.com/feeds/videos.xml?channel_id=...), which
// YouTube itself does not send CORS headers for — that's why this can't run
// directly in the browser and needs to run here on the server side instead.
//
// LIMITATION (this is the trade-off of the free route): the RSS feed only
// ever contains the channel's latest ~15 uploads, not the full history.
// There is no free way to get older videos — that needs the paid-tier-free
// but-quota-limited YouTube Data API v3 with an API key. Run this function
// periodically (e.g. a daily cron via Supabase's pg_cron + pg_net, or trigger
// it by hand from the dashboard) and it will pick up new uploads as they land.
//
// Deploy:
//   supabase functions deploy youtube-sync
// Call from the dashboard:
//   supabase.functions.invoke('youtube-sync', { body: { handle: '@your_channel' } })

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const { handle, channelId: channelIdInput } = await req.json().catch(() => ({}));
    if (!handle && !channelIdInput) {
      return json({ error: 'أرسل handle (مثال: @bilakinaa) أو channelId.' }, 400);
    }

    const channelId = channelIdInput || (await resolveChannelId(handle));
    if (!channelId) {
      return json({ error: 'تعذّر العثور على القناة. تحقق من المعرّف.' }, 404);
    }

    const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
    if (!feedRes.ok) return json({ error: 'تعذّر قراءة قائمة الفيديوات من يوتيوب.' }, 502);

    const xml = await feedRes.text();
    const videos = parseFeed(xml);
    if (videos.length === 0) return json({ added: 0, skipped: 0, total: 0, message: 'لا فيديوات في الخلاصة.' });

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // One query for everything already stored, instead of one query per video.
    const ids = videos.map((v) => v.youtube_id);
    const { data: existing, error: lookupError } = await supabase
      .from('videos')
      .select('youtube_id')
      .in('youtube_id', ids);
    if (lookupError) return json({ error: lookupError.message }, 500);

    const known = new Set((existing ?? []).map((r: { youtube_id: string }) => r.youtube_id));
    const fresh = videos.filter((v) => !known.has(v.youtube_id));

    let added = 0;
    if (fresh.length > 0) {
      const { error: insertError } = await supabase.from('videos').insert(
        fresh.map((v) => ({
          youtube_id: v.youtube_id,
          title: v.title,
          description: v.description,
          published_at: v.published_at,
          featured: false,
          hero_order: null,
          hero_subtitle: null,
        }))
      );
      // Previously a failed insert was silently counted as "not added" and the
      // caller was told everything was fine. Surface it instead.
      if (insertError) return json({ error: insertError.message }, 500);
      added = fresh.length;
    }
    const skipped = videos.length - fresh.length;

    return json({ added, skipped, total: videos.length });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

// A handle's real channel ID is embedded in its public page's HTML/JSON-LD.
async function resolveChannelId(handle: string): Promise<string | null> {
  const clean = handle.startsWith('@') ? handle : `@${handle}`;
  const res = await fetch(`https://www.youtube.com/${clean}`, {
    headers: {
      // Without these, YouTube may answer EU-region servers with a cookie-consent
      // page that doesn't contain the channel ID, so the regex below finds nothing.
      Cookie: 'CONSENT=YES+1; SOCS=CAI',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const m = html.match(/"channelId":"(UC[0-9A-Za-z_-]{22})"/);
  return m ? m[1] : null;
}

// Minimal Atom-feed parser — avoids pulling in a full XML library for 4 fields.
function parseFeed(xml: string) {
  const entries = xml.split('<entry>').slice(1);
  return entries.map((block) => ({
    youtube_id: pick(block, 'yt:videoId'),
    title: decode(pick(block, 'title')),
    description: decode(pick(block, 'media:description')),
    published_at: pick(block, 'published'),
  })).filter((v) => v.youtube_id);
}

function pick(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : '';
}

function decode(s: string): string {
  return s
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}