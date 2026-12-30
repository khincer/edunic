import { httpServerHandler } from 'cloudflare:node';
import Fastify from 'fastify';

declare const STARTUP_READY: boolean;

const app = Fastify({ logger: false, pluginTimeout: 2000 });
app.get('/health', async () => ({ ok: true }));
app.post(
  '/json',
  {
    schema: {
      body: {
        type: 'object',
        required: ['fixture'],
        properties: { fixture: { type: 'string' } },
      },
    },
  },
  async (request, reply) => reply.code(201).send(request.body),
);

// Enable only for the startup variant. The compatibility date already allows
// code generation during startup; pg, PDF and Queue checks have a separate entry.
if (STARTUP_READY) await app.ready();
const bridge = httpServerHandler(app.server);

export default {
  async fetch(request: Request, bindings: unknown, ctx: unknown) {
    await app.ready();
    return bridge.fetch(request, bindings, ctx);
  },
};
