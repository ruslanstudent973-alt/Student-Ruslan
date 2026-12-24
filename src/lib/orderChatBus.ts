import { EventEmitter } from "node:events";

export interface OrderChatEventPayload {
  type: "message" | "read";
  orderId: string;
  message?: Record<string, any>;
  readBy?: "admin" | "customer";
  timestamp: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __yuyuOrderChatBus: EventEmitter | undefined;
}

function getBus(): EventEmitter {
  if (!globalThis.__yuyuOrderChatBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalThis.__yuyuOrderChatBus = emitter;
  }
  return globalThis.__yuyuOrderChatBus;
}

export function publishOrderChatEvent(payload: OrderChatEventPayload): void {
  const bus = getBus();
  bus.emit(`order:${payload.orderId}`, payload);
  bus.emit("admin:all", payload);
}

export function subscribeOrderChat(
  orderId: string,
  handler: (payload: OrderChatEventPayload) => void
): () => void {
  const bus = getBus();
  const channel = `order:${orderId}`;
  bus.on(channel, handler);
  return () => {
    bus.off(channel, handler);
  };
}
