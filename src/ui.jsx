import React, { useEffect, useRef } from "react";
import { IconBackArrow, IconCamera, IconSpinner } from "./icons.jsx";
import { formatBytes } from "./image.js";

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "👏"];

export function ActionSheet({ message, onReply, onCopy, onDeleteMe, onDeleteEveryone, onReact, onSaveSticker, onClose, t }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sheet-layer" onClick={onClose}>
      <div className="sheet action-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="reaction-row">
          {REACTIONS.map((emoji) => (
            <button key={emoji} className="reaction-pick" onClick={() => onReact(emoji)} aria-label={`React ${emoji}`}>
              {emoji}
            </button>
          ))}
        </div>
        <button className="sheet-item" onClick={onReply}>
          <span className="sheet-icon">↩</span> {t("reply")}
        </button>
        {message.sticker_url && !message.deleted_for_everyone && (
          <button className="sheet-item" onClick={onSaveSticker}>
            <span className="sheet-icon">★</span> {t("saveSticker")}
          </button>
        )}
        {!message.image_url && !message.sticker_url && !message.deleted_for_everyone && (
          <button className="sheet-item" onClick={onCopy}>
            <span className="sheet-icon">⧉</span> {t("copy")}
          </button>
        )}
        <button className="sheet-item" onClick={onDeleteMe}>
          <span className="sheet-icon">🗑</span> {t("deleteMe")}
        </button>
        <button className="sheet-item danger" onClick={onDeleteEveryone}>
          <span className="sheet-icon">🗑</span> {t("deleteEveryone")}
        </button>
        <button className="sheet-item muted" onClick={onClose}>
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

export function PhotoPreview({ photo, onChangeLimit, onSend, onCancel, sending, t }) {
  const options = [
    { key: "unlimited", label: t("unlimited"), value: null },
    { key: "once", label: t("once"), value: 1 },
    { key: "five", label: t("views5"), value: 5 },
    { key: "six", label: t("views6"), value: 6 },
  ];
  return (
    <div className="sheet-layer preview-layer">
      <div className="preview-sheet">
        <div className="preview-top">
          <button className="preview-close" onClick={onCancel} aria-label="Cancel">
            <IconBackArrow />
          </button>
          <span className="preview-title">{t("sendPhoto")}</span>
          <span className="preview-size">{formatBytes(photo.bytes)} · webp</span>
        </div>

        <div className="preview-stage">
          <div className="preview-image-wrap">
            <img src={photo.url} alt="" />
            <span className="preview-badge">{photo.limit ? `${photo.limit}` : "∞"}</span>
          </div>
        </div>

        <div className="preview-limits">
          <p className="preview-label">{t("howMany")}</p>
          <div className="limit-chips">
            {options.map((opt) => (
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
          {sending ? <IconSpinner size={20} /> : t("send")}
        </button>
      </div>
    </div>
  );
}

export function ProfileSheet({ me, other, profiles, onPick, onClose, uploading, t }) {
  const fileRef = useRef(null);
  const avatar = profiles[me];
  return (
    <div className="sheet-layer" onClick={onClose}>
      <div className="sheet profile-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="profile-head">{t("profilePhoto")}</div>
        <div className="profile-body">
          <button className="profile-avatar-btn" onClick={() => fileRef.current?.click()} aria-label="Change photo">
            {avatar ? <img src={avatar} alt="" /> : <span className="profile-initial">{me.charAt(0).toUpperCase()}</span>}
            <span className="profile-cam">{uploading ? <IconSpinner size={16} /> : <IconCamera size={16} />}</span>
          </button>
          <div className="profile-copy">
            <strong>{me}</strong>
            <span>{t("profileHint", { other: other.charAt(0).toUpperCase() + other.slice(1) })}</span>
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
          {t("done")}
        </button>
      </div>
    </div>
  );
}

export function Lightbox({ src, limited, remaining, onClose, t }) {
  return (
    <div className="image-lightbox" onClick={onClose}>
      <div className="lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt="" />
        {limited && (
          <div className="lightbox-note">{remaining > 0 ? t("viewsLeft", { n: remaining }) : t("lastView")}</div>
        )}
        <button className="lightbox-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  );
}
