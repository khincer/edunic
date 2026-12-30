import { httpServerHandler } from 'cloudflare:node';
import { buildApp } from '../../apps/edunic-api/src/app';

export default {
  async fetch(request: Request, bindings: unknown, ctx: unknown) {
    const app = await buildApp();
    await app.ready();
    return httpServerHandler(app.server).fetch(request, bindings, ctx);
  },
};
