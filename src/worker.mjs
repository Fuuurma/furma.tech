import handler from "../.open-next/worker.js";
import { boundRequestBody } from "./lib/bounded-request-body.ts";

export * from "../.open-next/worker.js";

const furmaWorker = {
  async fetch(request, env, ctx) {
    const bounded = await boundRequestBody(request);
    if (bounded instanceof Response) {
      return bounded;
    }
    return handler.fetch(bounded, env, ctx);
  },
};

export default furmaWorker;
