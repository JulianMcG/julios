// The Claude calls the clip jobs make: what's on the screen and what to press,
// whether a few frames are real gameplay, and a short line about a game.
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { MODEL } from './common.mjs';

let client = null;
export const hasKey = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const api = () => (client ||= new Anthropic());

// running cost, for the log (Claude Haiku 5.5: $0.10 in / $0.50 out per million tokens)
export const usage = { input: 0, output: 0, calls: 0 };
const PRICE = { in: 0.10 / 1e6, out: 0.50 / 1e6 };
export const spent = () => usage.input * PRICE.in + usage.output * PRICE.out;

async function ask({ system, content, schema, maxTokens = 2000 }) {
  const res = await api().messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
  });
  usage.calls++;
  usage.input += res.usage?.input_tokens || 0;
  usage.output += res.usage?.output_tokens || 0;
  if (res.stop_reason === 'refusal' || !res.parsed_output) throw new Error(`no answer (${res.stop_reason})`);
  return res.parsed_output;
}

const jpeg = (buf) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: buf.toString('base64') } });

const STEP_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['state', 'seen', 'actions', 'play'],
  properties: {
    state: { type: 'string', enum: ['loading', 'ad', 'menu', 'gameplay', 'game_over', 'error', 'other'] },
    seen: { type: 'string', description: 'What is on screen, in a few words.' },
    actions: {
      type: 'array',
      description: 'Up to 3 inputs to do next, in order.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'x', 'y', 'key', 'ms'],
        properties: {
          type: { type: 'string', enum: ['click', 'key', 'wait'] },
          x: { type: 'integer', description: 'Pixel x in the screenshot, for click (else 0).' },
          y: { type: 'integer', description: 'Pixel y in the screenshot, for click (else 0).' },
          key: { type: 'string', description: 'For key: a Playwright key name like Space, Enter, ArrowLeft, KeyW (else "").' },
          ms: { type: 'integer', description: 'How long to hold the key or the click, or to wait, in ms.' },
        },
      },
    },
    play: {
      type: 'object',
      additionalProperties: false,
      required: ['keys', 'mouse'],
      description: 'How to keep playing once in gameplay: keys to press now and then, and whether to click or move the mouse.',
      properties: {
        keys: { type: 'array', items: { type: 'string' } },
        mouse: { type: 'string', enum: ['none', 'click', 'move', 'drag'] },
      },
    },
  },
};

const STEP_SYSTEM = `You drive a web browser that is recording a short muted gameplay clip of a browser game for a game website's featured card.
Goal: get past loading screens, ads, title screens, menus, tutorials and pop-ups as fast as possible and into real gameplay, then keep the game moving and looking lively (not dying instantly, not paused).
Each turn you get a screenshot (pixel coordinates match it exactly) and say what state the game is in and what to do next.
Rules:
- Click buttons like Play, Start, Continue, Skip, Close, X, a level or a mode. Pick the quickest way into a match or level. Prefer single player.
- Never click anything that signs in, buys, opens a shop, rates, shares, or leads to another website. Never type text except to skip a name box with Enter.
- If an ad is playing, wait or click its Skip/Close button.
- In gameplay, give inputs that play the game sensibly, and fill "play" with the keys and mouse use the game needs.
- If nothing changes after your clicks, try the centre of the game, then Space or Enter.`;

export async function nextStep({ shot, game, history }) {
  return ask({
    system: STEP_SYSTEM,
    schema: STEP_SCHEMA,
    content: [
      jpeg(shot),
      { type: 'text', text: `Game: ${game.name}\nAbout it: ${game.description || '(no description)'}\nControls listed by the site: ${JSON.stringify(game.controls || null)}\nScreenshot size: 1280x720.\nWhat you did so far (oldest first):\n${history.slice(-6).join('\n') || '(nothing yet)'}` },
    ],
  });
}

const JUDGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['gameplay', 'score', 'why'],
  properties: {
    gameplay: { type: 'boolean' },
    score: { type: 'integer', description: '0 to 10: how good these frames would look as a looping preview of the game.' },
    why: { type: 'string' },
  },
};

// a few frames from the chosen stretch: real play, not a menu, ad, loading or game-over screen?
export async function judge({ frames, game }) {
  return ask({
    system: 'You check frames from a short muted clip meant to preview a browser game on a game website. Say whether they show real gameplay (not a menu, title, ad, loading, tutorial text, pause or game-over screen) and how good a looping preview they would make.',
    schema: JUDGE_SCHEMA,
    maxTokens: 1000,
    content: [...frames.map(jpeg), { type: 'text', text: `Game: ${game.name}. These are ${frames.length} frames spread over the clip.` }],
  });
}

const DESC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['description'],
  properties: { description: { type: 'string' } },
};

// one short line about a game, under 10 words
export async function describe({ game, image }) {
  const r = await ask({
    system: 'You write the one-line description for a game on a browser game website. Under 10 words, plain and lively, sentence case, ending with a full stop. Say what you do in the game. No hype words like "ultimate" or "epic", no emoji, no quotes. If you are not sure what the game is, describe only what the picture and the details show.',
    schema: DESC_SCHEMA,
    maxTokens: 500,
    content: [
      ...(image ? [jpeg(image)] : []),
      { type: 'text', text: `Game: ${game.name}\nCategories: ${(game.categories || []).join(', ')}\nTags: ${(game.tags || []).slice(0, 12).join(', ')}${image ? '\nThe picture is a frame from the game.' : ''}` },
    ],
  });
  return r.description.trim();
}
