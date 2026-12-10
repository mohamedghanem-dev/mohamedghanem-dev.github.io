import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { subscribePush } from "./push.js";
import { playSend, playReceive } from "./sounds.js";
import { compressToWebp } from "./image.js";
import Composer from "./Composer.jsx";
import MessageBubble, { dayLabel, formatTime } from "./MessageBubble.jsx";
import { Lightbox, ProfileSheet, REACTIONS } from "./ui.jsx";
import StickerPicker from "./StickerPicker.jsx";
import PhotoEditor from "./PhotoEditor.jsx";
import ContactProfile from "./ContactProfile.jsx";
import StoryCard from "./StoryCard.jsx";
import { IconBackArrow, IconVideo } from "./icons.jsx";
import { detectLang, makeT, setLang } from "./i18n.js";

const HIDDEN_KEY_PREFIX = "plane_hidden_";
const LONG_PRESS_MS = 420;
const TYPING_TIMEOUT_MS = 2500;
const MOVE_CANCEL_PX = 12;
const SWIPE_TRIGGER_PX = 56;
const SWIPE_MAX_PX = 80;
const HEARTBEAT_MS = 20000;
const MEET_PRESETS = [15, 30, 60, 120];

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

function formatLastSeen(iso, t) {
  if (!iso) return null;
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  const tail = min < 1 ? t("justNow") : min < 60 ? t("minAgo", { n: min }) : Math.floor(min / 60) < 24 ? t("hourAgo", { n: Math.floor(min / 60) }) : t("dayAgo", { n: Math.floor(min / 24) });
  return `${t("lastSeen")} ${tail}`;
}

function storagePathFromUrl(url) {
  const marker = "/object/public/chat-images/";
  const i = url?.indexOf(marker);
  return i >= 0 ? decodeURIComponent(url.slice(i + marker.length).split("?")[0]) : null;
}

export default function Chat({ me, other, onLogout }) {
  const [lang] = useState(() => detectLang());
  const t = useMemo(() => makeT(lang), [lang]);
  useEffect(() => {
    setLang(lang);
  }, [lang]);

  const [messages, setMessages] = useState([]);
  const messagesRef = useRef([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const [profiles, setProfiles] = useState({});
  const [text, setText] = useState("");
  const [otherOnline, setOtherOnline] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherLastSeen, setOtherLastSeen] = useState(null);
  const [hidden, setHidden] = useState(() => loadHidden(me));
  const [consumed, setConsumed] = useState(() => new Set());
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [note, setNote] = useState("");
  const [starredOpen, setStarredOpen] = useState(false);
  const [forwardFor, setForwardFor] = useState(null);
  const [infoFor, setInfoFor] = useState(null);
  const [deleteChoiceFor, setDeleteChoiceFor] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [meetPickerOpen, setMeetPickerOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("");
  const [swipe, setSwipe] = useState({ id: null, x: 0 });
  const [stickersOpen, setStickersOpen] = useState(false);

  const bottomRef = useRef(null);
  const channelRef = useRef(null);
  const otherTypingTimeoutRef = useRef(null);
  const pressTimerRef = useRef(null);
  const suppressTapRef = useRef(false);
  const firstLoadRef = useRef(true);
  const inputRef = useRef(null);
  const gestureRef = useRef({ id: null, startX: 0, startY: 0, mode: null });

  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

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
    supabase
      .from("profiles")
      .select("*")
      .then(({ data }) => {
        if (cancelled || !data) return;
        const map = {};
        data.forEach((p) => {
          map[p.username] = p.avatar_url;
        });
        setProfiles(map);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel("messages-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        setMessages((prev) => [...prev, payload.new]);
        if (payload.new.sender === other) {
          playReceive();
          notifyIfHidden(payload.new);
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
        setMessages((prev) => prev.map((m) => (m.id === payload.new.id ? { ...m, ...payload.new } : m)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [other]);

  useEffect(() => {
    const channel = supabase
      .channel("profiles-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new || payload.old;
        if (!row?.username) return;
        setProfiles((prev) => ({ ...prev, [row.username]: row.avatar_url }));
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  useEffect(() => {
    const channel = supabase.channel("presence-room", { config: { presence: { key: me } } });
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
        if (status === "SUBSCRIBED") await channel.track({ online_at: new Date().toISOString() });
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
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      bottomRef.current?.scrollIntoView();
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, editing]);

  function notifyIfHidden(message) {
    if (document.visibilityState === "visible") return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    new Notification("plane", {
      body: message.view_limit || message.image_url || message.sticker_url ? "Photo" : message.content,
      icon: "/icon-192.png",
      vibrate: [80, 40, 80],
    });
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 1900);
  }

  function handleTextChange(value) {
    setText(value);
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { user: me } });
  }

  function replyPayload(target) {
    if (!target) return {};
    return {
      reply_to_id: target.id,
      reply_sender: target.sender,
      reply_content: target.sticker_url ? "Sticker" : target.image_url ? "Photo" : target.content,
    };
  }

  async function sendMessage() {
    const content = text.trim();
    if (!content) return;
    const payload = { sender: me, content, ...replyPayload(replyTo) };
    setText("");
    setReplyTo(null);
    playSend();
    const { error } = await supabase.from("messages").insert(payload);
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    }
  }

  async function sendSticker(url) {
    setStickersOpen(false);
    playSend();
    const { error } = await supabase
      .from("messages")
      .insert({ sender: me, content: "", sticker_url: url, ...replyPayload(replyTo) });
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    } else {
      setReplyTo(null);
    }
  }

  async function sendGif(url) {
    setStickersOpen(false);
    playSend();
    const { error } = await supabase
      .from("messages")
      .insert({ sender: me, content: "", image_url: url, ...replyPayload(replyTo) });
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    } else {
      setReplyTo(null);
    }
  }

  async function saveSticker(message) {
    setSelected(null);
    const { error } = await supabase.from("stickers").insert({ owner: me, url: message.sticker_url });
    showToast(error ? t("cantSticker") : t("stickerSaved"));
  }

  async function pickMeet(minutes) {
    if (!minutes || minutes <= 0) return;
    setMeetPickerOpen(false);
    setCustomMinutes("");
    const target = new Date(Date.now() + minutes * 60000).toISOString();
    const label = minutes % 60 === 0 && minutes >= 60 ? `${minutes / 60}h` : `${minutes} min`;
    const { error } = await supabase
      .from("messages")
      .insert({ sender: me, content: `Let's meet in ${label}`, meet_at: target });
    if (error) console.error(error);
  }

  // ---- photos ----
  function handleImagePick(file) {
    if (!file.type.startsWith("image/")) {
      showToast(t("cantReadImage"));
      return;
    }
    setEditing({ src: URL.createObjectURL(file), name: file.name });
  }

  async function sendEdited({ file, caption, limit, hd }) {
    setSendingPhoto(true);
    try {
      const { file: webp } = await compressToWebp(
        file,
        hd ? { maxDim: 2000, maxBytes: 220 * 1024, minQuality: 0.55 } : {}
      );
      const path = `${me}/${Date.now()}.webp`;
      const { error: uploadError } = await supabase.storage
        .from("chat-images")
        .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from("chat-images").getPublicUrl(path);
      const payload = {
        sender: me,
        content: caption || "",
        image_url: pub.publicUrl,
        view_limit: limit ?? null,
        ...replyPayload(replyTo),
      };
      const { error } = await supabase.from("messages").insert(payload);
      if (error) throw error;
      if (editing?.src) URL.revokeObjectURL(editing.src);
      setEditing(null);
      setReplyTo(null);
      playSend();
    } catch (err) {
      console.error(err);
      showToast(t("cantSendPhoto"));
    } finally {
      setSendingPhoto(false);
    }
  }

  function openImage(url) {
    if (suppressTapRef.current) {
      suppressTapRef.current = false;
      return;
    }
    setLightbox({ url, limited: false });
  }

  async function openLimited(message) {
    if (suppressTapRef.current) {
      suppressTapRef.current = false;
      return;
    }
    if (message.sender === me) {
      setLightbox({ url: message.image_url, limited: false, remaining: 0 });
      return;
    }
    const { data, error } = await supabase.rpc("open_limited_photo", { p_id: message.id });
    const row = Array.isArray(data) ? data[0] : data;
    if (error) {
      console.error(error);
      showToast(t("cantOpen"));
      return;
    }
    if (!row?.allowed) {
      setConsumed((prev) => new Set(prev).add(message.id));
      showToast(t("cantAgain"));
      return;
    }
    setLightbox({ url: row.image_url, limited: true, remaining: row.remaining ?? 0, id: message.id });
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, views: (m.views || 0) + 1 } : m))
    );
  }

  function closeLightbox() {
    if (lightbox?.limited && lightbox.remaining === 0 && lightbox.id) {
      setConsumed((prev) => new Set(prev).add(lightbox.id));
    }
    setLightbox(null);
  }

  // ---- gestures ----
  function onPointerDown(e, message) {
    gestureRef.current = { id: message.id, startX: e.clientX, startY: e.clientY, mode: null };
    pressTimerRef.current = setTimeout(() => {
      if (gestureRef.current.id === message.id && gestureRef.current.mode === null) {
        gestureRef.current.mode = "action";
        suppressTapRef.current = true;
        if (navigator.vibrate) navigator.vibrate(12);
        setSelected(message);
      }
    }, LONG_PRESS_MS);
  }

  function onPointerMove(e, message) {
    const g = gestureRef.current;
    if (g.id !== message.id || g.mode === "action") return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (g.mode === null) {
      if (Math.abs(dx) > MOVE_CANCEL_PX && Math.abs(dx) > Math.abs(dy) * 1.3) {
        g.mode = "swipe";
        clearTimeout(pressTimerRef.current);
        setSwipe({ id: message.id, x: 0 });
      } else if (Math.abs(dy) > MOVE_CANCEL_PX || Math.abs(dx) > MOVE_CANCEL_PX) {
        g.mode = "scroll";
        clearTimeout(pressTimerRef.current);
      }
    }
    if (g.mode === "swipe") {
      const clamped = Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, dx));
      setSwipe({ id: message.id, x: clamped });
    }
  }

  function onPointerUp(message) {
    const g = gestureRef.current;
    clearTimeout(pressTimerRef.current);
    if (g.mode === "swipe") {
      if (Math.abs(swipe.x) >= SWIPE_TRIGGER_PX) {
        startReply(message);
        if (navigator.vibrate) navigator.vibrate(12);
      }
      setSwipe({ id: null, x: 0 });
    }
    gestureRef.current = { id: null, startX: 0, startY: 0, mode: null };
  }

  function onPointerCancel() {
    clearTimeout(pressTimerRef.current);
    setSwipe({ id: null, x: 0 });
    gestureRef.current = { id: null, startX: 0, startY: 0, mode: null };
  }

  function startReply(message) {
    setReplyTo({
      id: message.id,
      sender: message.sender,
      content: message.sticker_url ? "Sticker" : message.image_url ? "Photo" : message.content,
    });
    setSelected(null);
    setTimeout(() => inputRef.current?.focus(), 30);
  }

  function scrollToMessage(id) {
    if (!id) return;
    const el = document.getElementById(`msg-${id}`);
    if (!el) {
      showToast(t("cantOpen"));
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("flash-highlight");
    setTimeout(() => el.classList.remove("flash-highlight"), 1200);
  }

  // ---- message actions ----
  async function reactTo(message, emoji) {
    // read the freshest copy so a reaction that landed from the other phone a
    // moment ago is kept instead of being overwritten by a stale snapshot
    const latest = messagesRef.current.find((m) => m.id === message.id) || message;
    const next = { ...(latest.reactions || {}) };
    if (next[me] === emoji) delete next[me];
    else next[me] = emoji;
    setSelected(null);
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, reactions: next } : m)));
    const { error } = await supabase.from("messages").update({ reactions: next }).eq("id", message.id);
    if (error) {
      console.error(error);
      showToast(t("cantReact"));
    }
  }

  function copyMessage(message) {
    navigator.clipboard?.writeText(message.content || "").then(() => showToast("Copied"));
    setSelected(null);
  }

  function deleteForMe(message) {
    const next = new Set(hidden).add(message.id);
    setHidden(next);
    saveHidden(me, next);
    setSelected(null);
    showToast(t("deletedForYou"));
  }

  async function deleteForEveryone(message) {
    setSelected(null);
    const patch = {
      deleted_for_everyone: true,
      deleted_at: new Date().toISOString(),
      content: "",
      image_url: null,
      view_limit: null,
      meet_at: null,
      reactions: {},
    };
    const path = message.image_url ? storagePathFromUrl(message.image_url) : null;
    const { error } = await supabase.from("messages").update(patch).eq("id", message.id);
    if (error) {
      console.error(error);
      showToast(t("cantDelete"));
      return;
    }
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, ...patch } : m)));
    if (path) supabase.storage.from("chat-images").remove([path]).then(() => {});
    showToast(t("deletedForAll"));
  }

  function deleteAllMessages() {
    setMenuOpen(false);
    const ok = window.confirm(
      "Clear this chat? It only hides the messages on your side — the other person still sees them."
    );
    if (!ok) return;
    const next = new Set(hidden);
    messages.forEach((m) => next.add(m.id));
    setHidden(next);
    saveHidden(me, next);
    showToast(t("clearedForYou"));
  }

  // ---- profile photo ----
  async function saveAvatar(file) {
    setSavingAvatar(true);
    try {
      const { file: webp } = await compressToWebp(file, { maxDim: 512, maxBytes: 60 * 1024 });
      const path = `avatars/${me}.webp`;
      const { error: uploadError } = await supabase.storage
        .from("chat-images")
        .upload(path, webp, { contentType: "image/webp", upsert: true, cacheControl: "60" });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from("chat-images").getPublicUrl(path);
      const url = `${pub.publicUrl}?v=${Date.now()}`;
      const { error } = await supabase
        .from("profiles")
        .upsert({ username: me, avatar_url: url, updated_at: new Date().toISOString() }, { onConflict: "username" });
      if (error) throw error;
      setProfiles((prev) => ({ ...prev, [me]: url }));
      showToast(t("photoUpdated"));
    } catch (err) {
      console.error(err);
      showToast(t("cantAvatar"));
    } finally {
      setSavingAvatar(false);
    }
  }

  useEffect(() => {
    let alive = true;
    setNote("");
    supabase
      .from("contact_notes")
      .select("note")
      .eq("owner", me)
      .eq("contact", other)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data) setNote(data.note || "");
      });
    return () => {
      alive = false;
    };
  }, [me, other]);

  const starred = useMemo(
    () => new Set(messages.filter((m) => (m.starred_by || []).includes(me)).map((m) => m.id)),
    [messages, me]
  );
  const pinned = useMemo(
    () => new Set(messages.filter((m) => (m.pinned_by || []).includes(me)).map((m) => m.id)),
    [messages, me]
  );

  async function togglePin(message) {
    const list = message.pinned_by || [];
    const had = list.includes(me);
    const next = had ? list.filter((who) => who !== me) : [...list, me];
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, pinned_by: next } : m)));
    setSelected(null);
    setInfoFor(null);
    showToast(had ? t("unpin") : t("pinned"));
    const { error } = await supabase.from("messages").update({ pinned_by: next }).eq("id", message.id);
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    }
  }

  async function saveNote(value) {
    setNote(value);
    const { error } = await supabase
      .from("contact_notes")
      .upsert({ owner: me, contact: other, note: value, updated_at: new Date().toISOString() }, { onConflict: "owner,contact" });
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    }
  }

  async function toggleStar(message) {
    const list = message.starred_by || [];
    const had = list.includes(me);
    const next = had ? list.filter((who) => who !== me) : [...list, me];
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, starred_by: next } : m)));
    setSelected(null);
    showToast(had ? t("unstarred") : t("starred"));
    const { error } = await supabase.from("messages").update({ starred_by: next }).eq("id", message.id);
    if (error) {
      console.error(error);
      showToast(t("cantSend"));
    }
  }

  async function forwardTo(message) {
    try {
      const payload = {
        sender: me,
        content: message.content || "",
        image_url: message.image_url || null,
        sticker_url: message.sticker_url || null,
      };
      const { error } = await supabase.from("messages").insert(payload);
      if (error) throw error;
      playSend();
      showToast(t("forwarded"));
    } catch (err) {
      console.error(err);
      showToast(t("cantSend"));
    } finally {
      setForwardFor(null);
      setSelected(null);
    }
  }

  const visible = messages.filter((m) => !hidden.has(m.id));
  const starredMessages = messages.filter((m) => starred.has(m.id));
  const avatar = profiles[other];

  return (
    <div className="screen chat-screen">
      {selected ? (
        <SelectionBar
          message={selected}
          starred={starred.has(selected.id)}
          t={t}
          onBack={() => setSelected(null)}
          onCopy={() => copyMessage(selected)}
          onDelete={() => setDeleteChoiceFor(selected)}
          onStar={() => toggleStar(selected)}
          onForward={() => setForwardFor(selected)}
          onInfo={() => setInfoFor(selected)}
        />
      ) : (
      <header className="chat-header">
        <button className="icon-btn back-btn" onClick={() => { setMenuOpen(false); setMeetPickerOpen(false); }} aria-label="Back">
          <IconBackArrow />
        </button>
        <button className="header-identity" onClick={() => setContactOpen(true)} aria-label={t("contactInfo")}>
          <div className="avatar">
            {avatar ? <img src={avatar} alt="" /> : other.charAt(0).toUpperCase()}
          </div>
          <div className="header-text">
            <h2>{other}</h2>
            <div className="flight-status">
              {otherTyping ? (
                <span className="typing-dots" aria-label="typing">
                  <span />
                  <span />
                  <span />
                </span>
              ) : otherOnline ? (
                <span className="status online">{t("online")}</span>
              ) : (
                <span className="status offline">{formatLastSeen(otherLastSeen, t) || t("offline")}</span>
              )}
            </div>
          </div>
        </button>
        <div className="header-actions">
          <div className="menu-wrap">
            <button className="icon-btn" onClick={() => setMeetPickerOpen((v) => !v)} aria-label={t("meet")}>
              <IconVideo />
            </button>
            {meetPickerOpen && (
              <>
                <div className="menu-overlay" onClick={() => setMeetPickerOpen(false)} />
                <div className="dropdown-menu meet-menu">
                  {MEET_PRESETS.map((min) => (
                    <button key={min} className="dropdown-item" onClick={() => pickMeet(min)}>
                      {min >= 60 ? `${min / 60}${lang === "ar" ? " ساعة" : "h"}` : `${min} ${t("minutes")}`}
                    </button>
                  ))}
                  <form
                    className="custom-meet-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      pickMeet(parseInt(customMinutes, 10));
                    }}
                  >
                    <input
                      type="number"
                      min="1"
                      placeholder={t("minutes")}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(e.target.value)}
                    />
                    <button type="submit">{t("set")}</button>
                  </form>
                </div>
              </>
            )}
          </div>
          <div className="menu-wrap">
            <button className="icon-btn" onClick={() => setMenuOpen((v) => !v)} aria-label="More">
              ⋮
            </button>
            {menuOpen && (
              <>
                <div className="menu-overlay" onClick={() => setMenuOpen(false)} />
                <div className="dropdown-menu">
                  <button
                    className="dropdown-item plain"
                    onClick={() => {
                      setMenuOpen(false);
                      setProfileOpen(true);
                    }}
                  >
                    {t("profile")}
                  </button>
                  <button
                    className="dropdown-item plain"
                    onClick={() => {
                      setMenuOpen(false);
                      setStoryOpen(true);
                    }}
                  >
                    {t("storyCard")}
                  </button>
                  <button
                    className="dropdown-item plain"
                    onClick={() => {
                      setMenuOpen(false);
                      setStarredOpen(true);
                    }}
                  >
                    {t("starredMessages")}
                  </button>
                  <button className="dropdown-item plain" onClick={deleteAllMessages}>
                    {t("clearChat")}
                  </button>
                  <button className="dropdown-item" onClick={onLogout}>
                    {t("logout")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      )}

      {selected && !selected.deleted_for_everyone && (
        <div className="sel-reactions">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              className="sel-react"
              onClick={() => {
                reactTo(selected, emoji);
                setSelected(null);
              }}
            >
              {emoji}
            </button>
          ))}
          {selected.sticker_url && (
            <button
              className="sel-react sel-save"
              onClick={() => {
                const m = selected;
                setSelected(null);
                saveSticker(m);
              }}
              title={t("saveSticker")}
            >
              ＋
            </button>
          )}
        </div>
      )}

      <div className="messages">
        {visible.map((m, i) => {
          const prev = visible[i - 1];
          const showDay = !prev || dayLabel(prev.created_at, t) !== dayLabel(m.created_at, t);
          return (
            <React.Fragment key={m.id}>
              {showDay && <div className="day-chip">{dayLabel(m.created_at, t)}</div>}
              <MessageBubble
                message={m}
                mine={m.sender === me}
                selected={selected?.id === m.id}
                offset={swipe.id === m.id ? swipe.x : 0}
                consumed={consumed.has(m.id)}
                lang={lang}
                t={t}
                onOpenImage={openImage}
                onOpenLimited={openLimited}
                onQuoteClick={scrollToMessage}
                gesture={{
                  onPointerDown: (e) => onPointerDown(e, m),
                  onPointerMove: (e) => onPointerMove(e, m),
                  onPointerUp: () => onPointerUp(m),
                  onPointerCancel,
                }}
              />
            </React.Fragment>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {toast && <div className="toast">{toast}</div>}

      <Composer
        text={text}
        onChange={handleTextChange}
        onSend={sendMessage}
        onPickImage={handleImagePick}
        onOpenStickers={() => setStickersOpen(true)}
        uploading={sendingPhoto}
        inputRef={inputRef}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        t={t}
      />


      {storyOpen && (
        <StoryCard me={me} other={other} lang={lang} t={t} onClose={() => setStoryOpen(false)} />
      )}

      {contactOpen && (
        <ContactProfile
          other={other}
          avatar={profiles[other]}
          messages={messages}
          starred={starred}
          pinned={pinned}
          note={note}
          lang={lang}
          t={t}
          onChangeMyPhoto={() => setProfileOpen(true)}
          onOpenImage={openImage}
          onOpenMessage={scrollToMessage}
          onSaveNote={saveNote}
          onClose={() => setContactOpen(false)}
        />
      )}

      {deleteChoiceFor && (
        <div className="sheet-layer" onClick={() => setDeleteChoiceFor(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button
              className="sheet-item"
              onClick={() => {
                const m = deleteChoiceFor;
                setDeleteChoiceFor(null);
                setSelected(null);
                deleteForMe(m);
              }}
            >
              <span className="sheet-icon">🗑</span> {t("deleteMe")}
            </button>
            <button
              className="sheet-item danger"
              onClick={() => {
                const m = deleteChoiceFor;
                setDeleteChoiceFor(null);
                setSelected(null);
                deleteForEveryone(m);
              }}
            >
              <span className="sheet-icon">🗑</span> {t("deleteEveryone")}
            </button>
            <button className="sheet-item muted" onClick={() => setDeleteChoiceFor(null)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {forwardFor && (
        <div className="sheet-layer" onClick={() => setForwardFor(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">{t("forwardTo")}</div>
            <button className="sheet-item" onClick={() => forwardTo(forwardFor)}>
              <span className="sheet-icon">💬</span> {other}
            </button>
            <button className="sheet-item muted" onClick={() => setForwardFor(null)}>
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {infoFor && (
        <div className="sheet-layer" onClick={() => setInfoFor(null)}>
          <div className="sheet info-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">{t("messageInfo")}</div>
            <div className="info-row">
              <span>{t("sender")}</span>
              <b>{infoFor.sender}</b>
            </div>
            <div className="info-row">
              <span>{t("sent")}</span>
              <b>{new Date(infoFor.created_at).toLocaleString("en-GB")}</b>
            </div>
            {!!infoFor.view_limit && (
              <div className="info-row">
                <span>{t("views")}</span>
                <b>
                  {(infoFor.views || []).length}/{infoFor.view_limit}
                </b>
              </div>
            )}
            <button
              className="sheet-item"
              onClick={() => togglePin(infoFor)}
            >
              <span className="sheet-icon">📌</span> {pinned.has(infoFor.id) ? t("unpin") : t("pin")}
            </button>
            {infoFor.sticker_url && (
              <button
                className="sheet-item"
                onClick={() => {
                  const m = infoFor;
                  setInfoFor(null);
                  setSelected(null);
                  saveSticker(m);
                }}
              >
                <span className="sheet-icon">★</span> {t("saveSticker")}
              </button>
            )}
            <button className="sheet-item muted" onClick={() => setInfoFor(null)}>
              {t("close")}
            </button>
          </div>
        </div>
      )}

      {starredOpen && (
        <div className="starred-screen">
          <header className="chat-header">
            <button className="icon-btn" onClick={() => setStarredOpen(false)} aria-label="Back">
              <IconBackArrow />
            </button>
            <h2 className="starred-title">{t("starredMessages")}</h2>
          </header>
          <div className="starred-list">
            {starredMessages.length === 0 && <div className="starred-empty">{t("noStarred")}</div>}
            {starredMessages.map((m) => (
              <div key={m.id} className="starred-item" onClick={() => { setStarredOpen(false); scrollToMessage(m.id); }}>
                <div className="starred-meta">
                  {m.sender} · {formatTime(m.created_at, lang)}
                </div>
                <div className="starred-text">
                  {m.content || (m.sticker_url ? t("sticker") : t("photo"))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {stickersOpen && (
        <StickerPicker
          me={me}
          onSendSticker={sendSticker}
          onSendGif={sendGif}
          onClose={() => setStickersOpen(false)}
          t={t}
        />
      )}

      {editing && (
        <PhotoEditor
          src={editing.src}
          t={t}
          onDone={sendEdited}
          onCancel={() => {
            URL.revokeObjectURL(editing.src);
            setEditing(null);
          }}
        />
      )}

      {lightbox && (
        <Lightbox
          src={lightbox.url}
          limited={lightbox.limited}
          remaining={lightbox.remaining}
          t={t}
          onClose={closeLightbox}
        />
      )}

      {profileOpen && (
        <ProfileSheet
          me={me}
          other={other}
          profiles={profiles}
          onPick={saveAvatar}
          onClose={() => setProfileOpen(false)}
          uploading={savingAvatar}
          t={t}
        />
      )}
    </div>
  );
}

function SelectionBar({ message, starred, t, onBack, onCopy, onDelete, onStar, onForward, onInfo }) {
  return (
    <header className="chat-header sel-bar">
      <button className="icon-btn" onClick={onBack} aria-label="Back">
        <IconBackArrow />
      </button>
      <span className="sel-count">1</span>
      <div className="sel-actions">
        <button className="icon-btn" onClick={onCopy} aria-label={t("copy")} title={t("copy")}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <rect x="9" y="9" width="11" height="11" rx="2.4" />
            <path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4H6.5A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9" />
          </svg>
        </button>
        <button className="icon-btn" onClick={onDelete} aria-label={t("delete")} title={t("delete")}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 7h16M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
            <path d="M6.5 7l.9 12.1A1.9 1.9 0 0 0 9.3 21h5.4a1.9 1.9 0 0 0 1.9-1.9L17.5 7" />
            <path d="M10.5 11v6M13.5 11v6" />
          </svg>
        </button>
        <button className="icon-btn" onClick={onStar} aria-label={starred ? t("unstar") : t("star")} title={starred ? t("unstar") : t("star")}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill={starred ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.8l5.9-.9z" />
          </svg>
        </button>
        <button className="icon-btn" onClick={onForward} aria-label={t("forward")} title={t("forward")}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 5.5l6.5 6-6.5 6v-3.6c-6 0-8.6 1.9-9.5 4.1 0-6.4 3.4-9.2 9.5-9.4z" />
          </svg>
        </button>
        <button className="icon-btn" onClick={onInfo} aria-label={t("info")} title={t("info")}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="12" cy="12" r="8.4" />
            <path d="M12 11v5.4" />
            <circle cx="12" cy="7.9" r="1.1" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
    </header>
  );
}
