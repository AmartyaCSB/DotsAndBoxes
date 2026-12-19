import { routePartykitRequest } from 'partyserver';
import type { Env } from './env';
import { ALLOWED_ORIGINS } from './index';

export { DotsAndBoxes } from './index';
export { Stats } from './stats';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const res = await routePartykitRequest(request, env, {
      // Reject WebSocket upgrades from origins we don't recognize. The Worker
      // URL is public; without this, any page could open a socket and burn quota.
      onBeforeConnect: (req) => {
        const origin = req.headers.get('origin') || '';
        if (!ALLOWED_ORIGINS.some(p => p.test(origin))) {
          return new Response('Forbidden origin', { status: 403 });
        }
        return undefined;
      },
      // The stats counter is read-only from outside. Rooms write to it through
      // their Durable Object binding, which never passes through this router.
      onBeforeRequest: (req, lobby) => {
        if (lobby.className === 'Stats' && req.method !== 'GET' && req.method !== 'OPTIONS') {
          return new Response('method not allowed', { status: 405 });
        }
        return undefined;
      },
    });
    return res ?? new Response('Not Found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;
