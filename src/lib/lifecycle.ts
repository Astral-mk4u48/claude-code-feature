import { logger } from "./logger";

type ShutdownHook = () => Promise<void> | void;

const hooks = new Set<ShutdownHook>();
let registered = false;
let shuttingDown = false;

export function isShuttingDown(): boolean {
  return shuttingDown;
}

export function registerShutdownHook(hook: ShutdownHook): () => void {
  hooks.add(hook);
  ensureSignalHandlers();
  return () => {
    hooks.delete(hook);
  };
}

export function ensureSignalHandlers(): void {
  if (registered || typeof process === "undefined" || typeof process.on !== "function") {
    return;
  }
  registered = true;

  const handleSignal = async (signal: NodeJS.Signals) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, "received shutdown signal, draining handlers");

    for (const hook of hooks) {
      try {
        await hook();
      } catch (err) {
        logger.error({ err, signal }, "shutdown hook failed");
      }
    }

    logger.info({ signal }, "shutdown hooks completed");
  };

  process.once("SIGTERM", () => {
    void handleSignal("SIGTERM");
  });
  process.once("SIGINT", () => {
    void handleSignal("SIGINT");
  });
}
