import { watch } from "node:fs";
import { dirname } from "node:path";

const SETTLE_MS = 40;
const BACKSTOP_MS = 2000;

/**
 * Calls back when the file may have changed. Editors save by renaming a new
 * file over the old one, which ends a watch on the file itself, so this
 * watches its folder. The event may name either file, so its name is no use.
 * Under load, and on network drives, events get lost, so it also calls back
 * every two seconds.
 */
export function watchFile(file: string, changed: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watcher = watch(dirname(file), () => {
    clearTimeout(timer);
    timer = setTimeout(changed, SETTLE_MS);
  });
  // A folder that is removed must not stop a server that holds other reviews.
  watcher.on("error", () => watcher.close());
  const backstop = setInterval(changed, BACKSTOP_MS);
  return () => {
    clearTimeout(timer);
    clearInterval(backstop);
    watcher.close();
  };
}

export interface EventStreams {
  open(first: object): Response;
  send(event: object): void;
  count(): number;
  close(): void;
}

export function eventStreams(headers: Record<string, string>): EventStreams {
  const open = new Set<ReadableStreamDefaultController<string>>();
  const encode = (event: object) => `data: ${JSON.stringify(event)}\n\n`;
  return {
    open(first) {
      let own: ReadableStreamDefaultController<string>;
      const stream = new ReadableStream<string>({
        start(controller) {
          own = controller;
          open.add(controller);
          controller.enqueue(encode(first));
        },
        cancel() {
          open.delete(own);
        },
      });
      return new Response(stream, { headers: { ...headers, "Content-Type": "text/event-stream" } });
    },
    send(event) {
      for (const controller of open) controller.enqueue(encode(event));
    },
    count: () => open.size,
    close() {
      for (const controller of open) controller.close();
      open.clear();
    },
  };
}
