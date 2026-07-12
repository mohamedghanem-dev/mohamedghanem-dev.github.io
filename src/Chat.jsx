import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { subscribePush } from "./push.js";
import { playSend, playReceive } from "./sounds.js";

const HIDDEN_KEY_PREFIX = "plane_hidden_";
const LONG_PRESS_MS = 420;
const TYPING_TIMEOUT_MS = 2500;

function loadHidden(me) {
  try {
    return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY_PREFIX + me) || "[]"));
  } catch {
    return new Set();
  }
}
function saveHidden(me, set) {
  localStorage.setItem(HIDDEN_KEY_PREFIX + me, JSON.stringify([...set]));
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

export default function Chat({ me, other, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [otherOnline, setOtherOnline] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [hidden, setHidden] = useState(() => loadHidden(me));
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const bottomRef = useRef(null);
  const channelRef = useRef(null);
  const otherTypingTimeoutRef = useRef(null);
  const pressTimerRef = useRef(null);
  const pressMovedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const firstLoadRef = useRef(true);

  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  // Load history
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!cancelled && data) setMessages(data);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Realtime: new + deleted messages
  useEffect(() => {
    const channel = supabase
      .channel("messages-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new]);
          if (payload.new.sender === other) {
            playReceive();
            notifyIfHidden(payload.new);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [other]);

  // Presence (online) + broadcast (typing) on one channel
  useEffect(() => {
    const channel = supabase.channel("presence-room", {
      config: { presence: { key: me } },
    });
    channelRef.current = channel;

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOtherOnline(Boolean(state[other] && state[other].length > 0));
      })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.user !== other) return;
        setOtherTyping(true);
        clearTimeout(otherTypingTimeoutRef.current);
        otherTypingTimeoutRef.current = setTimeout(() => setOtherTyping(false), TYPING_TIMEOUT_MS);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, other]);

  // Push notifications only when installed
  useEffect(() => {
    if (isInstalled) subscribePush(me);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInstalled]);

  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      bottomRef.current?.scrollIntoView();
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function notifyIfHidden(message) {
    if (document.visibilityState === "visible") return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    new Notification("plane", { body: message.content, icon: "/icon-192.png" });
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 1800);
  }

  function handleTextChange(e) {
    setText(e.target.value);
    const channel = channelRef.current;
    if (!channel) return;
    channel.send({ type: "broadcast", event: "typing", payload: { user: me } });
  }

  async function sendMessage(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setText("");
    playSend();
    const { error } = await supabase.from("messages").insert({ sender: me, content });
    if (error) console.error(error);
  }

  // --- Selection / long-press ---
  function startPress(id) {
    pressMovedRef.current = false;
    pressTimerRef.current = setTimeout(() => {
      if (!pressMovedRef.current) enterSelection(id);
    }, LONG_PRESS_MS);
  }
  function cancelPress() {
    clearTimeout(pressTimerRef.current);
  }
  function movePress() {
    pressMovedRef.current = true;
    cancelPress();
  }

  function enterSelection(id) {
    setSelecting(true);
    setSelectedIds(new Set([id]));
    suppressClickRef.current = true;
    if (navigator.vibrate) navigator.vibrate(15);
  }

  function tapMessage(id) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (!selecting) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.size === 0) setSelecting(false);
      return next;
    });
  }

  function exitSelection() {
    setSelecting(false);
    setSelectedIds(new Set());
  }

  const selectedMessages = messages.filter((m) => selectedIds.has(m.id));
  const allSelectedMine = selectedMessages.length > 0 && selectedMessages.every((m) => m.sender === me);

  function copySelected() {
    const ordered = messages.filter((m) => selectedIds.has(m.id));
    const text = ordered.map((m) => m.content).join("\n");
    navigator.clipboard?.writeText(text).then(() => showToast("Copied"));
    exitSelection();
  }

  function deleteForMe() {
    const next = new Set(hidden);
    selectedIds.forEach((id) => next.add(id));
    setHidden(next);
    saveHidden(me, next);
    showToast("Deleted for you");
    exitSelection();
  }

  async function deleteForEveryone() {
    const ids = [...selectedIds];
    exitSelection();
    const { error } = await supabase.from("messages").delete().in("id", ids);
    if (error) {
      console.error(error);
      showToast("Couldn't delete");
    } else {
      showToast("Deleted for everyone");
    }
  }

  function deleteAllMessages() {
    setMenuOpen(false);
    const ok = window.confirm("Clear all messages? This only hides them on your side — the other person still sees them.");
    if (!ok) return;
    const allIds = messages.map((m) => m.id);
    const next = new Set(hidden);
    allIds.forEach((id) => next.add(id));
    setHidden(next);
    saveHidden(me, next);
    showToast("Cleared for you");
  }

  const visibleMessages = messages.filter((m) => !hidden.has(m.id));

  return (
    <div className="screen chat-screen">
      {selecting ? (
        <header className="chat-header selection-header">
          <button className="icon-btn" onClick={exitSelection} aria-label="Cancel">
            ✕
          </button>
          <span className="selection-count">{selectedIds.size}</span>
          <div className="selection-actions">
            <button className="icon-btn" onClick={copySelected} aria-label="Copy">
              Copy
            </button>
            <button className="icon-btn" onClick={deleteForMe} aria-label="Delete for me">
              Delete for me
            </button>
            {allSelectedMine && (
              <button className="icon-btn danger" onClick={deleteForEveryone} aria-label="Unsend">
                Unsend
              </button>
            )}
          </div>
        </header>
      ) : (
        <header className="chat-header">
          <div className="header-identity">
            <div className="avatar">{other.charAt(0).toUpperCase()}</div>
            <div>
              <h2>{other}</h2>
              <div className="flight-status">
                {otherTyping ? (
                  <span className="typing-track">
                    <span className="typing-label">typing</span>
                    <span className="dashed-path">
                      <span className="mini-plane">✈</span>
                    </span>
                  </span>
                ) : otherOnline ? (
                  <span className="status online">
                    <span className="online-dot" /> Online now
                  </span>
                ) : (
                  <span className="status offline">Offline</span>
                )}
              </div>
            </div>
          </div>
          <div className="header-actions">
            <div className="menu-wrap">
              <button
                className="icon-btn kebab"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="More options"
              >
                ⋮
              </button>
              {menuOpen && (
                <>
                  <div className="menu-overlay" onClick={() => setMenuOpen(false)} />
                  <div className="dropdown-menu">
                    <button className="dropdown-item danger" onClick={deleteAllMessages}>
                      Clear chat (just for you)
                    </button>
                  </div>
                </>
              )}
            </div>
            <button className="logout-btn" onClick={onLogout}>
              Log out
            </button>
          </div>
        </header>
      )}

      <div className="messages">
        {visibleMessages.map((m) => {
          const mine = m.sender === me;
          const isSelected = selectedIds.has(m.id);
          return (
            <div
              key={m.id}
              className={`bubble-row ${mine ? "mine" : "theirs"} ${isSelected ? "selected" : ""}`}
              onPointerDown={() => startPress(m.id)}
              onPointerUp={cancelPress}
              onPointerLeave={cancelPress}
              onPointerMove={movePress}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => tapMessage(m.id)}
            >
              {selecting && (
                <span className={`select-check ${isSelected ? "checked" : ""}`}>
                  {isSelected ? "✓" : ""}
                </span>
              )}
              <div className={mine ? "bubble mine" : "bubble theirs"}>
                <span className="bubble-text">{m.content}</span>
                <span className="bubble-time">{formatTime(m.created_at)}</span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {toast && <div className="toast">{toast}</div>}

      <form className="composer" onSubmit={sendMessage}>
        <input type="text" placeholder="Message" value={text} onChange={handleTextChange} />
        <button type="submit" aria-label="Send">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M3 11.5L21 3l-7.5 18-2.8-7.2L3 11.5z"
              stroke="white"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </form>
    </div>
  );
}
