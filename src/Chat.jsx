import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { subscribePush } from "./push.js";
import { playSend, playReceive } from "./sounds.js";

const HIDDEN_KEY_PREFIX = "plane_hidden_";
const LONG_PRESS_MS = 420;
const TYPING_TIMEOUT_MS = 2500;
const MOVE_CANCEL_PX = 12;
const SWIPE_TRIGGER_PX = 56;
const SWIPE_MAX_PX = 80;
const HEARTBEAT_MS = 20000;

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

function IconClock({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7v5l3.2 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IconCamera({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M4 8.5c0-.83.67-1.5 1.5-1.5H8l1.2-1.6c.19-.25.48-.4.8-.4h4c.32 0 .61.15.8.4L16 7h2.5c.83 0 1.5.67 1.5 1.5v9c0 .83-.67 1.5-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="13" r="3.4" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function IconSpinner({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="spin">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function IconPlaneSmall({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M21 11l-7-4V4.5a1.5 1.5 0 0 0-3 0V7l-7 4v2l7-2.2V16l-2 1.5V19l3.5-1 3.5 1v-1.5L14 16v-5.2l7 2.2v-2z" />
    </svg>
  );
}

function formatTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function formatLastSeen(iso) {
  if (!iso) return null;
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "Last seen just now";
  if (min < 60) return `Last seen ${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `Last seen ${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `Last seen ${day}d ago`;
}

const MEET_PRESETS = [15, 30, 60, 120];

function formatCountdown(ms) {
  if (ms <= 0) return null;
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function MeetCountdown({ target }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const remaining = new Date(target).getTime() - now;
  const label = formatCountdown(remaining);
  return (
    <div className="meet-block">
      <span className="meet-icon">
        <IconClock size={13} />
      </span>
      {label ? (
        <span>
          Meets in <strong>{label}</strong>
        </span>
      ) : (
        <span className="meet-due">
          It's time <IconPlaneSmall size={13} />
        </span>
      )}
    </div>
  );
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
  const [replyTo, setReplyTo] = useState(null); // { id, sender, content }
  const [swipeId, setSwipeId] = useState(null);
  const [swipeX, setSwipeX] = useState(0);
  const [meetPickerOpen, setMeetPickerOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("");
  const [otherLastSeen, setOtherLastSeen] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);
  const [, forceTick] = useState(0);

  const bottomRef = useRef(null);
  const channelRef = useRef(null);
  const otherTypingTimeoutRef = useRef(null);
  const pressTimerRef = useRef(null);
  const suppressClickRef = useRef(false);
  const firstLoadRef = useRef(true);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const gestureRef = useRef({ id: null, startX: 0, startY: 0, mode: null, moved: false });

  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300)
      .then(({ data }) => {
        if (!cancelled && data) setMessages(data.reverse());
      });
    return () => {
      cancelled = true;
    };
  }, []);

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

  useEffect(() => {
    if (isInstalled) subscribePush(me);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInstalled]);

  useEffect(() => {
    function beat() {
      supabase
        .from("last_seen")
        .upsert({ username: me, last_active: new Date().toISOString() }, { onConflict: "username" })
        .then(() => {});
    }
    beat();
    const id = setInterval(beat, HEARTBEAT_MS);
    function onVisible() {
      if (document.visibilityState === "visible") beat();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  useEffect(() => {
    supabase
      .from("last_seen")
      .select("last_active")
      .eq("username", other)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setOtherLastSeen(data.last_active);
      });

    const channel = supabase
      .channel("last-seen-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "last_seen", filter: `username=eq.${other}` },
        (payload) => setOtherLastSeen(payload.new.last_active)
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [other]);

  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      bottomRef.current?.scrollIntoView();
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pendingImage]);

  function notifyIfHidden(message) {
    if (document.visibilityState === "visible") return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    new Notification("plane", {
      body: message.image_url ? "Photo" : message.content,
      icon: "/icon-192.png",
      vibrate: [80, 40, 80],
    });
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
    const payload = { sender: me, content };
    if (replyTo) {
      payload.reply_to_id = replyTo.id;
      payload.reply_sender = replyTo.sender;
      payload.reply_content = replyTo.content;
    }
    setReplyTo(null);
    const { error } = await supabase.from("messages").insert(payload);
    if (error) console.error(error);
  }

  async function pickMeet(minutes) {
    if (!minutes || minutes <= 0) return;
    setMeetPickerOpen(false);
    setCustomMinutes("");
    const target = new Date(Date.now() + minutes * 60000).toISOString();
    const label =
      minutes % 60 === 0 && minutes >= 60 ? `${minutes / 60}h` : `${minutes} min`;
    const { error } = await supabase
      .from("messages")
      .insert({ sender: me, content: `Let's meet in ${label}`, meet_at: target });
    if (error) console.error(error);
  }

  function submitCustomMeet(e) {
    e.preventDefault();
    const minutes = parseInt(customMinutes, 10);
    if (!minutes || minutes <= 0) return;
    pickMeet(minutes);
  }

  // --- Images ---
  async function handleImagePick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setPendingImage(previewUrl);
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${me}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("chat-images")
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from("chat-images").getPublicUrl(path);
      const payload = { sender: me, content: "", image_url: pub.publicUrl };
      if (replyTo) {
        payload.reply_to_id = replyTo.id;
        payload.reply_sender = replyTo.sender;
        payload.reply_content = replyTo.content;
      }
      setReplyTo(null);
      playSend();
      const { error } = await supabase.from("messages").insert(payload);
      if (error) throw error;
    } catch (err) {
      console.error(err);
      showToast("Couldn't send image");
    } finally {
      setUploading(false);
      setPendingImage(null);
      URL.revokeObjectURL(previewUrl);
    }
  }

  // --- Gesture handling: long-press (select) vs horizontal swipe (reply) ---
  function onBubblePointerDown(e, id) {
    gestureRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      mode: null,
      moved: false,
    };
    pressTimerRef.current = setTimeout(() => {
      if (gestureRef.current.id === id && gestureRef.current.mode === null) {
        enterSelection(id);
        gestureRef.current.mode = "select";
      }
    }, LONG_PRESS_MS);
  }

  function onBubblePointerMove(e, id) {
    const g = gestureRef.current;
    if (g.id !== id || g.mode === "select") return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (g.mode === null) {
      if (Math.abs(dx) > MOVE_CANCEL_PX && Math.abs(dx) > Math.abs(dy) * 1.3) {
        g.mode = "swipe";
        clearTimeout(pressTimerRef.current);
        setSwipeId(id);
      } else if (Math.abs(dy) > MOVE_CANCEL_PX || Math.abs(dx) > MOVE_CANCEL_PX) {
        g.mode = "scroll";
        clearTimeout(pressTimerRef.current);
      }
    }
    if (g.mode === "swipe") {
      const clamped = Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, dx));
      setSwipeX(clamped);
    }
  }

  function onBubblePointerUp(id, message) {
    const g = gestureRef.current;
    clearTimeout(pressTimerRef.current);
    if (g.mode === "swipe") {
      if (Math.abs(swipeX) >= SWIPE_TRIGGER_PX) {
        startReply(message);
        if (navigator.vibrate) navigator.vibrate(12);
      }
      setSwipeId(null);
      setSwipeX(0);
    }
    gestureRef.current = { id: null, startX: 0, startY: 0, mode: null, moved: false };
  }

  function onBubblePointerCancel() {
    clearTimeout(pressTimerRef.current);
    setSwipeId(null);
    setSwipeX(0);
    gestureRef.current = { id: null, startX: 0, startY: 0, mode: null, moved: false };
  }

  function startReply(message) {
    setReplyTo({ id: message.id, sender: message.sender, content: message.image_url ? "Photo" : message.content });
    inputRef.current?.focus();
  }

  function scrollToMessage(id) {
    if (!id) return;
    const el = document.getElementById(`msg-${id}`);
    if (!el) {
      showToast("Original message not loaded");
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("flash-highlight");
    setTimeout(() => el.classList.remove("flash-highlight"), 1200);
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
    const text = ordered.map((m) => (m.image_url ? "[photo]" : m.content)).join("\n");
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
    const ok = window.confirm(
      "Clear all messages? This only hides them on your side — the other person still sees them."
    );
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
                  <span className="typing-dots" aria-label="typing">
                    <span />
                    <span />
                    <span />
                  </span>
                ) : otherOnline ? (
                  <span className="status online">
                    <span className="online-dot" /> Online now
                  </span>
                ) : (
                  <span className="status offline">{formatLastSeen(otherLastSeen) || "Offline"}</span>
                )}
              </div>
            </div>
          </div>
          <div className="header-actions">
            <div className="menu-wrap">
              <button className="icon-btn kebab" onClick={() => setMeetPickerOpen((v) => !v)} aria-label="Let's meet">
                <IconClock />
              </button>
              {meetPickerOpen && (
                <>
                  <div className="menu-overlay" onClick={() => setMeetPickerOpen(false)} />
                  <div className="dropdown-menu meet-menu">
                    {MEET_PRESETS.map((min) => (
                      <button key={min} className="dropdown-item" onClick={() => pickMeet(min)}>
                        In {min >= 60 ? `${min / 60}h` : `${min} min`}
                      </button>
                    ))}
                    <form className="custom-meet-form" onSubmit={submitCustomMeet}>
                      <input
                        type="number"
                        min="1"
                        placeholder="Custom minutes"
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(e.target.value)}
                      />
                      <button type="submit">Set</button>
                    </form>
                  </div>
                </>
              )}
            </div>
            <div className="menu-wrap">
              <button className="icon-btn kebab" onClick={() => setMenuOpen((v) => !v)} aria-label="More options">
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
          const isSwiping = swipeId === m.id;
          const offset = isSwiping ? swipeX : 0;
          return (
            <div
              key={m.id}
              id={`msg-${m.id}`}
              className={`bubble-row ${mine ? "mine" : "theirs"} ${isSelected ? "selected" : ""}`}
              onPointerDown={(e) => onBubblePointerDown(e, m.id)}
              onPointerMove={(e) => onBubblePointerMove(e, m.id)}
              onPointerUp={() => onBubblePointerUp(m.id, m)}
              onPointerCancel={onBubblePointerCancel}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => tapMessage(m.id)}
            >
              {selecting && (
                <span className={`select-check ${isSelected ? "checked" : ""}`}>{isSelected ? "✓" : ""}</span>
              )}
              {isSwiping && (
                <span
                  className="reply-hint"
                  style={{ opacity: Math.min(1, Math.abs(offset) / SWIPE_TRIGGER_PX) }}
                >
                  ↩
                </span>
              )}
              <div
                className={mine ? "bubble mine" : "bubble theirs"}
                style={{ transform: `translateX(${offset}px)` }}
              >
                {m.reply_content && (
                  <div
                    className="quote-block"
                    onClick={(e) => {
                      e.stopPropagation();
                      scrollToMessage(m.reply_to_id);
                    }}
                  >
                    <span className="quote-sender">{m.reply_sender}</span>
                    <span className="quote-text">{m.reply_content}</span>
                  </div>
                )}
                {m.image_url ? (
                  <img
                    src={m.image_url}
                    alt=""
                    className="bubble-image"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFullscreenImage(m.image_url);
                    }}
                  />
                ) : (
                  <span className="bubble-text">{m.content}</span>
                )}
                {m.meet_at && <MeetCountdown target={m.meet_at} />}
                <span className="bubble-time">{formatTime(m.created_at)}</span>
              </div>
            </div>
          );
        })}
        {pendingImage && (
          <div className="bubble-row mine">
            <div className="bubble mine pending-bubble">
              <img src={pendingImage} alt="" className="bubble-image" />
              <span className="pending-overlay">
                <IconSpinner />
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {toast && <div className="toast">{toast}</div>}

      {fullscreenImage && (
        <div className="image-lightbox" onClick={() => setFullscreenImage(null)}>
          <img src={fullscreenImage} alt="" />
        </div>
      )}

      {replyTo && (
        <div className="reply-preview">
          <div className="reply-preview-text">
            <span className="quote-sender">{replyTo.sender}</span>
            <span className="quote-text">{replyTo.content}</span>
          </div>
          <button className="reply-cancel" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
            ✕
          </button>
        </div>
      )}

      <form className="composer" onSubmit={sendMessage}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={handleImagePick}
        />
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="Send photo"
        >
          {uploading ? <IconSpinner /> : <IconCamera />}
        </button>
        <input
          ref={inputRef}
          type="text"
          placeholder="Message"
          value={text}
          onChange={handleTextChange}
        />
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
