import React, { useEffect, useRef } from "react";
import { IconCamera, IconEmoji, IconSend, IconSpinner } from "./icons.jsx";

const MAX_HEIGHT = 132; // ~5 lines, then the textarea scrolls inside itself

export default function Composer({ text, onChange, onSend, onPickImage, onOpenStickers, uploading, inputRef, replyTo, onCancelReply }) {
  const localRef = useRef(null);
  const taRef = inputRef || localRef;
  const fileRef = useRef(null);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "0px";
    const next = Math.min(el.scrollHeight, MAX_HEIGHT);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [text, taRef]);

  const coarse = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

  function onKeyDown(e) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (coarse) return; // phone keyboards send a newline, like WhatsApp
    e.preventDefault();
    onSend();
  }

  return (
    <div className="composer-wrap">
      {replyTo && (
        <div className="reply-preview">
          <div className="reply-preview-text">
            <span className="quote-sender">{replyTo.sender}</span>
            <span className="quote-text">{replyTo.content}</span>
          </div>
          <button className="reply-cancel" onClick={onCancelReply} aria-label="Cancel reply">
            ✕
          </button>
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onPickImage(f);
          }}
        />
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="Send photo"
        >
          {uploading ? <IconSpinner size={20} /> : <IconCamera />}
        </button>

        <button type="button" className="sticker-btn" onClick={onOpenStickers} aria-label="Stickers and GIFs">
          <IconEmoji />
        </button>

        <div className="input-pill">
          <textarea
            ref={taRef}
            rows={1}
            placeholder="Message"
            value={text}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>

        <button type="submit" className="send-btn" aria-label="Send">
          <IconSend />
        </button>
      </form>
    </div>
  );
}
