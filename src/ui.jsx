import React, { useEffect, useRef } from "react";
import { IconBack, IconCamera, IconSpinner } from "./icons.jsx";
import { formatBytes } from "./image.js";

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "👏"];

const VIEW_OPTIONS = [
  { key: "unlimited", label: "Unlimited", value: null },
  { key: "once", label: "View once", value: 1 },
  { key: "five", label: "5 views", value: 5 },
  { key: "six", label: "6 views", value: 6 },
];

function useDismiss(onClose) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
}

export function ActionSheet({ message, mine, onReply, onCopy, onDeleteMe, onDeleteEveryone, onReact, onSaveSticker, onClose }) {
  useDismiss(onClose);
  const myReaction = message.reactions?.[mine];

  return (
    <div className="sheet-layer" onClick={onClose}>
      <div className="sheet action-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="reaction-row">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              className={`reaction-pick ${myReaction === emoji ? "active" : ""}`}
              onClick={() => onReact(emoji)}
              aria-label={`React ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
        <button className="sheet-item" onClick={onReply}>
          <span className="sheet-icon">↩</span> Reply
        </button>
        {message.sticker_url && !message.deleted_for_everyone && (
          <button className="sheet-item" onClick={onSaveSticker}>
            <span className="sheet-icon">★</span> Save to my stickers
          </button>
        )}
        {!message.image_url && !message.sticker_url && !message.deleted_for_everyone && (
          <button className="sheet-item" onClick={onCopy}>
            <span className="sheet-icon">⧉</span> Copy
          </button>
        )}
        <button className="sheet-item" onClick={onDeleteMe}>
          <span className="sheet-icon">🗑</span> Delete for me
        </button>
        <button className="sheet-item danger" onClick={onDeleteEveryone}>
          <span className="sheet-icon">🗑</span> Delete for everyone
        </button>
        <button className="sheet-item muted" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function PhotoPreview({ photo, onChangeLimit, onSend, onCancel, sending }) {
  useDismiss(onCancel);
  return (
    <div className="sheet-layer preview-layer">
      <div className="preview-sheet">
        <div className="preview-top">
          <button className="preview-close" onClick={onCancel} aria-label="Cancel">
            <IconBack />
          </button>
          <span className="preview-title">Send photo</span>
          <span className="preview-size">{formatBytes(photo.bytes)} · webp</span>
        </div>

        <div className="preview-stage">
          <div className="preview-image-wrap">
            <img src={photo.url} alt="" />
            <span className="preview-badge">{photo.limit ? `${photo.limit}` : "∞"}</span>
          </div>
        </div>

        <div className="preview-limits">
          <p className="preview-label">How many times can it be opened?</p>
          <div className="limit-chips">
            {VIEW_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                className={`limit-chip ${photo.limit === opt.value ? "active" : ""}`}
                onClick={() => onChangeLimit(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button className="preview-send" onClick={onSend} disabled={sending}>
          {sending ? <IconSpinner size={20} /> : "Send"}
        </button>
      </div>
    </div>
  );
}

export function ProfileSheet({ me, other, profiles, onPick, onClose, uploading }) {
  useDismiss(onClose);
  const fileRef = useRef(null);
  const avatar = profiles[me];

  return (
    <div className="sheet-layer" onClick={onClose}>
      <div className="sheet profile-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="profile-head">Profile photo</div>
        <div className="profile-body">
          <button className="profile-avatar-btn" onClick={() => fileRef.current?.click()} aria-label="Change photo">
            {avatar ? <img src={avatar} alt="" /> : <span className="profile-initial">{me.charAt(0).toUpperCase()}</span>}
            <span className="profile-cam">
              {uploading ? <IconSpinner size={16} /> : <IconCamera size={16} />}
            </span>
          </button>
          <div className="profile-copy">
            <strong>{me}</strong>
            <span>Tap the circle to change your photo. {other.charAt(0).toUpperCase() + other.slice(1)} sees it in the chat header.</span>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onPick(f);
          }}
        />
        <button className="sheet-item muted" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

export function Lightbox({ src, limited, remaining, onClose }) {
  useDismiss(onClose);
  return (
    <div className="image-lightbox" onClick={onClose}>
      <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt="" />
        {limited && (
          <div className="lightbox-note">
            {remaining > 0 ? `${remaining} ${remaining === 1 ? "view" : "views"} left` : "Last view"}
          </div>
        )}
        <button className="lightbox-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
