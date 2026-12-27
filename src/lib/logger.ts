import pino from "pino";
import { getEnv } from "./env";

const env = getEnv();

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  base: {
    service: "claude-code-feature",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function createRequestLogger(route: string, requestId?: string) {
  const id = requestId && requestId.trim().length > 0 ? requestId : crypto.randomUUID();
  return {
    requestId: id,
    log: logger.child({ route, requestId: id }),
  };
}
