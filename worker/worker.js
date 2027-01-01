// Cloudflare Worker: reicht zwei Nachrichten-Feeds der Freien Presse an die Seite weiter.
// Nötig, weil ein Browser fremde Feeds meist nicht direkt laden darf. Gespeichert wird nur kurz im Zwischenspeicher.
const FEEDS = {
  '/reichenbach': 'https://www.freiepresse.de/vogtland/reichenbach/feed.atom',
  '/vogtland': 'https://www.freiepresse.de/vogtland/feed.atom',
};
const ERLAUBT = 'https://josiastrobel.github.io';

export default {
  async fetch(request) {
    const kopf = { 'Access-Control-Allow-Origin': ERLAUBT, 'Vary': 'Origin' };
    const feed = FEEDS[new URL(request.url).pathname];
    if (!feed || request.method !== 'GET') return new Response('Nicht gefunden', { status: 404, headers: kopf });
    try {
      const r = await fetch(feed, {
        headers: { 'Accept': 'application/atom+xml', 'User-Agent': 'Bibel-hoeren Feed-Reader (privat)' },
        cf: { cacheTtl: 600, cacheEverything: true },
      });
      if (!r.ok) return new Response('Feed antwortet mit ' + r.status, { status: 502, headers: kopf });
      return new Response(r.body, { headers: { ...kopf, 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'max-age=300' } });
    } catch (e) {
      return new Response('Feed nicht erreichbar', { status: 502, headers: kopf });
    }
  },
};
