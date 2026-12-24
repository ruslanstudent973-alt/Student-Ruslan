import React, { useEffect, useRef, useState } from 'react';
import {
  X, Send, Image as ImageIcon, Loader2, CheckCheck, Check,
  MessageSquare, ChevronLeft, RefreshCw
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Order, OrderMessage, User } from '../types';
import { SafeImage } from './YuyuPrimitives';
import { readStoredAdminDeviceToken } from '../utils/authHelpers';

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const OrderChatPanel: React.FC<{
  order: Partial<Order> & { id: string };
  currentUser: User | null;
  asAdmin?: boolean;
  onClose?: () => void;
  onMessagesRead?: (orderId: string) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ order, currentUser, asAdmin = false, onClose, onMessagesRead, notify }) => {
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [connected, setConnected] = useState(false);
  const lastCursorRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const buildHeaders = () => {
    const headers: Record<string, string> = {};
    if (asAdmin) {
      const token = readStoredAdminDeviceToken();
      if (token) headers['x-admin-device-token'] = token;
    }
    if (currentUser?.telegramId) {
      headers['x-user-id'] = currentUser.telegramId;
    }
    return headers;
  };

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/messages`, {
        headers: buildHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Xabarlarni yuklab bo‘lmadi');
      const list: OrderMessage[] = Array.isArray(data?.messages) ? data.messages : [];
      setMessages(list);
      if (list.length > 0) {
        lastCursorRef.current = Math.max(...list.map((m) => m.createdAtMs || 0));
      }
      onMessagesRead?.(order.id);
    } catch (e: any) {
      setError(e?.message || 'Xatolik');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [order.id, asAdmin]);

  // Real-time SSE connection with automatic reconnect replay
  useEffect(() => {
    const params = new URLSearchParams();
    if (asAdmin) {
      const token = readStoredAdminDeviceToken();
      if (token) params.set('adminToken', token);
    } else if (currentUser?.telegramId) {
      params.set('userId', currentUser.telegramId);
    }
    if (lastCursorRef.current > 0) {
      params.set('after', String(lastCursorRef.current));
    }

    const es = new EventSource(
      `/api/orders/${encodeURIComponent(order.id)}/messages/stream?${params.toString()}`
    );

    es.addEventListener('connected', () => setConnected(true));
    es.addEventListener('message', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data);
        const incoming: OrderMessage | undefined = payload?.message;
        if (!incoming) return;
        lastCursorRef.current = Math.max(lastCursorRef.current, incoming.createdAtMs || 0);
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          if (
            incoming.clientMessageId &&
            prev.some((m) => m.clientMessageId && m.clientMessageId === incoming.clientMessageId)
          ) {
            return prev.map((m) =>
              m.clientMessageId === incoming.clientMessageId ? incoming : m
            );
          }
          return [...prev, incoming];
        });
      } catch {}
    });

    es.addEventListener('read', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data);
        if (payload?.readBy === 'admin') {
          setMessages((prev) => prev.map((m) => ({ ...m, readByAdmin: true })));
        } else if (payload?.readBy === 'customer') {
          setMessages((prev) => prev.map((m) => ({ ...m, readByCustomer: true })));
        }
      } catch {}
    });

    es.onerror = () => setConnected(false);

    return () => {
      es.close();
      setConnected(false);
    };
  }, [order.id, asAdmin, currentUser?.telegramId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (imageUrl = '') => {
    const trimmed = text.trim();
    if (!trimmed && !imageUrl) return;
    const clientMessageId = `cl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setSending(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...buildHeaders() },
        body: JSON.stringify({
          text: trimmed,
          imageUrl,
          clientMessageId,
          senderName: asAdmin ? 'YUYU Admin' : currentUser?.username || 'Mijoz',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Xabar yuborilmadi');
      if (data?.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
        lastCursorRef.current = Math.max(lastCursorRef.current, data.message.createdAtMs || 0);
      }
      if (!imageUrl) setText('');
    } catch (e: any) {
      notify(e?.message || 'Xatolik', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleImagePick = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/reviews/upload', {
        method: 'POST',
        headers: buildHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.url) throw new Error(data?.error || 'Rasm yuklanmadi');
      await sendMessage(data.url);
    } catch (e: any) {
      notify(e?.message || 'Rasm yuklashda xatolik', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const thumb = order.selectedImage || order.selectedColorImage || '';

  return (
    <div className="flex flex-col h-full min-h-[420px] max-h-[82vh] bg-white/95 dark:bg-slate-900/95 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/70">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {thumb && (
            <SafeImage
              src={thumb}
              alt=""
              className="w-10 h-10 rounded-xl object-cover bg-white border border-slate-200 dark:border-slate-700 shrink-0"
            />
          )}
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
              Buyurtma #{order.id}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {asAdmin ? order.username || 'Mijoz' : 'Admin bilan jonli chat'}
              {connected ? ' · Jonli' : ' · Qayta ulanmoqda'}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Yopish"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Messages body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
        {loading ? (
          <div className="h-full flex items-center justify-center py-12 text-slate-400">
            <Loader2 size={22} className="animate-spin" />
          </div>
        ) : error ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            <button
              type="button"
              onClick={loadHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg yuyu-glass-subtle text-xs font-medium"
            >
              <RefreshCw size={13} />
              <span>Qayta urinish</span>
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center space-y-1.5">
            <MessageSquare size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Hali xabarlar yo'q
            </p>
            <p className="text-xs text-slate-400">
              O'lcham, yetkazib berish yoki to'lov bo'yicha savol bering
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = asAdmin ? m.senderRole === 'admin' : m.senderRole === 'customer';
            const read = asAdmin ? m.readByCustomer : m.readByAdmin;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 space-y-1.5 ${
                    mine
                      ? 'bg-[#0F294A] dark:bg-blue-600 text-white rounded-br-md'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700 rounded-bl-md'
                  }`}
                >
                  {!mine && (
                    <p className="text-[10px] font-semibold opacity-70">{m.senderName}</p>
                  )}
                  {m.imageUrl && (
                    <SafeImage
                      src={m.imageUrl}
                      alt="Chat rasmi"
                      className="max-h-52 rounded-xl object-cover"
                    />
                  )}
                  {m.text && <p className="text-sm whitespace-pre-wrap break-words">{m.text}</p>}
                  <div
                    className={`flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                      mine ? 'text-white/70' : 'text-slate-400'
                    }`}
                  >
                    <span>{formatTime(m.createdAtMs)}</span>
                    {mine && (read ? <CheckCheck size={12} /> : <Check size={12} />)}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0 bg-white dark:bg-slate-900"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => handleImagePick(e.target.files?.[0] || null)}
        />
        <button
          type="button"
          disabled={uploading || sending}
          onClick={() => fileRef.current?.click()}
          className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0 disabled:opacity-50"
          aria-label="Rasm yuborish"
        >
          {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImageIcon size={18} />}
        </button>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Xabar yozing..."
          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/40"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="p-2.5 rounded-xl bg-[#0F294A] dark:bg-blue-600 text-white hover:opacity-90 shrink-0 disabled:opacity-40"
          aria-label="Yuborish"
        >
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
        </button>
      </form>
    </div>
  );
};

export const OrderChatModal: React.FC<{
  order: (Partial<Order> & { id: string }) | null;
  currentUser: User | null;
  asAdmin?: boolean;
  onClose: () => void;
  onMessagesRead?: (orderId: string) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ order, currentUser, asAdmin = false, onClose, onMessagesRead, notify }) => (
  <AnimatePresence>
    {order && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg h-[560px] max-h-[88vh]"
        >
          <OrderChatPanel
            order={order}
            currentUser={currentUser}
            asAdmin={asAdmin}
            onClose={onClose}
            onMessagesRead={onMessagesRead}
            notify={notify}
          />
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const AdminChatsView: React.FC<{
  currentUser: User | null;
  onBack: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ currentUser, onBack, notify }) => {
  const [threads, setThreads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<(Partial<Order> & { id: string }) | null>(null);

  const loadThreads = async () => {
    setLoading(true);
    try {
      const token = readStoredAdminDeviceToken();
      const res = await fetch('/api/orders/unread-counts?scope=admin', {
        headers: token ? { 'x-admin-device-token': token } : {},
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.threads)) {
        setThreads(data.threads);
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MessageSquare size={22} className="text-[#0F294A] dark:text-blue-400" />
            <span>Buyurtma chatlari</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Mijozlar bilan buyurtma kontekstida jonli yozishma
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl yuyu-glass-subtle text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          <ChevronLeft size={16} />
          <span>Orqaga</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-2 max-h-[600px] overflow-y-auto pr-1">
          {loading ? (
            <div className="yuyu-glass rounded-2xl p-8 flex justify-center">
              <Loader2 size={20} className="animate-spin text-slate-400" />
            </div>
          ) : threads.length === 0 ? (
            <div className="yuyu-glass rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Hali buyurtma suhbatlari yo'q.
            </div>
          ) : (
            threads.map((th) => {
              const active = selectedOrder?.id === th.orderId;
              return (
                <button
                  key={th.orderId}
                  type="button"
                  onClick={() =>
                    setSelectedOrder({
                      id: th.orderId,
                      username: th.order?.username || th.lastSenderName,
                      selectedImage: th.order?.selectedImage || th.order?.selectedColorImage,
                      productName: th.order?.productName,
                    })
                  }
                  className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-center gap-3 ${
                    active
                      ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-500'
                      : 'yuyu-glass border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <SafeImage
                    src={th.order?.selectedImage || th.order?.selectedColorImage || ''}
                    alt=""
                    className="w-11 h-11 rounded-xl object-cover bg-white shrink-0 border border-slate-200 dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                        #{th.orderId}
                      </span>
                      {th.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold tabular-nums">
                          {th.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {th.order?.username || th.lastSenderName}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      {th.lastMessage}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8">
          {selectedOrder ? (
            <div className="h-[580px]">
              <OrderChatPanel
                order={selectedOrder}
                currentUser={currentUser}
                asAdmin
                onMessagesRead={(oid) =>
                  setThreads((prev) =>
                    prev.map((t) => (t.orderId === oid ? { ...t, unreadCount: 0 } : t))
                  )
                }
                notify={notify}
              />
            </div>
          ) : (
            <div className="yuyu-glass rounded-2xl h-[400px] flex flex-col items-center justify-center text-center p-6 space-y-2">
              <MessageSquare size={36} className="text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Suhbatni ko'rish uchun chapdan buyurtmani tanlang
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
