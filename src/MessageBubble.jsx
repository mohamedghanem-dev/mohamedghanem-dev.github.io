import React, { useEffect, useState } from "react";
import { IconClock, IconEye, IconLock, IconPlaneSmall, Ticks } from "./icons.jsx";

function formatCountdown(ms) {
  if (ms <= 0) return null;
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function MeetCountdown({ target, t }) {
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
          {t("meetsIn")} <strong>{label}</strong>
        </span>
      ) : (
        <span className="meet-due">
          {t("itsTime")} <IconPlaneSmall size={13} />
        </span>
      )}
    </div>
  );
}

export function formatTime(iso, lang) {
  return new Date(iso).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function dayLabel(iso, t) {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, today)) return t("today");
  if (same(d, yest)) return t("yesterday");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function LimitedPhoto({ message, mine, consumed, onOpen, t }) {
  const limit = message.view_limit || 1;
  const opened = message.views || 0;
  const remaining = Math.max(0, limit - opened);
  const done = consumed || remaining <= 0;
  const label = done ? t("openedPhoto") : t("photo");

  return (
    <button
      type="button"
      className={`limited-inline ${done ? "spent" : ""} ${mine ? "mine" : "theirs"}`}
      onClick={done ? undefined : onOpen}
      disabled={done}
      aria-label={done ? t("openedPhoto") : t("tapToOpen", { n: remaining })}
    >
      <span className="limited-count">{done ? 0 : remaining}</span>
      <span className="limited-label">{label}</span>
    </button>
  );
}

export default function MessageBubble({ selected, message, mine, offset, consumed, lang, t, onOpenImage, onOpenLimited, onQuoteClick, gesture }) {
  const m = message;
  const reactionList = Object.entries(m.reactions || {});

  return (
    <div
      className={`bubble-row ${mine ? "mine" : "theirs"} ${offset ? "swiping" : ""} ${selected ? "selected" : ""}`}
      id={`msg-${m.id}`}
      onPointerDown={gesture.onPointerDown}
      onPointerMove={gesture.onPointerMove}
      onPointerUp={gesture.onPointerUp}
      onPointerCancel={gesture.onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      {offset !== 0 && (
        <span className="reply-hint" style={{ opacity: Math.min(1, Math.abs(offset) / 56) }}>
          ↩
        </span>
      )}
      <div
        className={`bubble ${mine ? "mine" : "theirs"} ${m.sticker_url ? "sticker" : ""} ${m.image_url ? "photo" : ""} ${m.view_limit ? "viewonce" : ""}`}
        style={{ transform: `translateX(${offset}px)` }}
      >
        {m.deleted_for_everyone ? (
          <span className="bubble-text deleted">🚫 {t("deleted")}</span>
        ) : (
          <>
            {m.reply_content && (
              <button
                className="quote-card"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuoteClick(m.reply_to_id);
                }}
              >
                <span className="quote-body">
                  <span className="quote-sender">{m.reply_sender}</span>
                  <span className="quote-text">{m.reply_content}</span>
                </span>
              </button>
            )}
            {m.sticker_url ? (
              <img
                src={m.sticker_url}
                alt=""
                className="sticker-img"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenImage(m.sticker_url);
                }}
              />
            ) : m.view_limit ? (
              <LimitedPhoto message={m} mine={mine} consumed={consumed} onOpen={() => onOpenLimited(m)} t={t} />
            ) : m.image_url ? (
              <img
                src={m.image_url}
                alt=""
                className="bubble-image"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenImage(m.image_url);
                }}
              />
            ) : (
              <span className="bubble-text">{m.content}</span>
            )}
            {(m.image_url || m.sticker_url) && !m.view_limit && m.content && (
              <span className="bubble-text bubble-caption">{m.content}</span>
            )}
            {m.meet_at && <MeetCountdown target={m.meet_at} t={t} />}
          </>
        )}
        <span className="bubble-meta">
          <span className="bubble-time">{formatTime(m.created_at, lang)}</span>
          {mine && !m.deleted_for_everyone && <Ticks read />}
        </span>
        {reactionList.length > 0 && (
          <span className="bubble-reactions">
            {reactionList.map(([who, emoji]) => (
              <span key={who} className="reaction-emoji" title={who}>
                {emoji}
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
