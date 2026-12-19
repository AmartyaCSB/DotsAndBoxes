import type { DotsAndBoxes } from './index';
import type { Stats } from './stats';

// Durable Object bindings declared in wrangler.jsonc. partyserver routes
// /parties/<kebab-case binding>/<name>, so `Main` serves /parties/main/<roomId>
// (PartySocket's default party) and `Stats` serves /parties/stats/counter.
export interface Env {
  Main: DurableObjectNamespace<DotsAndBoxes>;
  Stats: DurableObjectNamespace<Stats>;
}
