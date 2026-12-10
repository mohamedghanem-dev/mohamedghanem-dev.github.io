import React, { useMemo, useState } from "react";
import { IconBackArrow } from "./icons.jsx";
import { formatTime } from "./MessageBubble.jsx";

const URL_RE = /(https?:\/\/[^\s]+)/g;

function snippet(m, t) {
  if (m.deleted_for_everyone) return t("deleted");
  if (m.content) return m.content;
  if (m.sticker_url) return t("sticker");
  if (m.image_url) return t("photo");
  return "";
}

export default function ContactProfile({
  other,
  avatar,
  messages,
  starred,
  pinned,
  note,
  lang,
  t,
  onChangeMyPhoto,
  onOpenImage,
  onOpenMessage,
  onSaveNote,
  onClose,
}) {
  const [tab, setTab] = useState("media");
  const [list, setList] = useState(null);
  const [draft, setDraft] = useState(note || "");
  const [savedAt, setSavedAt] = useState(null);

  const live = useMemo(() => messages.filter((m) => !m.deleted_for_everyone), [messages]);

  const photos = useMemo(() => live.filter((m) => m.image_url), [live]);

  const links = useMemo(() => {
    const out = [];
    live.forEach((m) => {
      if (!m.content) return;
      (m.content.match(URL_RE) || []).forEach((url) => out.push({ id: m.id, url, at: m.created_at, sender: m.sender }));
    });
    return out;
  }, [live]);

  const docs = useMemo(() => live.filter((m) => m.document_url), [live]);

  const starredList = useMemo(() => messages.filter((m) => starred.has(m.id)), [messages, starred]);
  const pinnedList = useMemo(() => messages.filter((m) => pinned.has(m.id)), [messages, pinned]);

  function saveNote() {
    onSaveNote(draft);
    setSavedAt(Date.now());
    setTimeout(() => setSavedAt(null), 1600);
  }

  return (
    <div className="contact-page">
      <header className="chat-header contact-header">
        <button className="icon-btn" onClick={onClose} aria-label="Back">
          <IconBackArrow />
        </button>
        <h2 className="contact-title">{list ? (list === "starred" ? t("starredMessages") : t("pinnedMessages")) : t("contactInfo")}</h2>
      </header>

      {list ? (
        <div className="contact-scroll">
          <div className="contact-list">
            {(list === "starred" ? starredList : pinnedList).length === 0 && (
              <div className="contact-empty">{list === "starred" ? t("noStarred") : t("noPinned")}</div>
            )}
            {(list === "starred" ? starredList : pinnedList).map((m) => (
              <button
                key={m.id}
                className="contact-msg"
                onClick={() => {
                  onOpenMessage(m.id);
                  onClose();
                }}
              >
                <span className="contact-msg-meta">
                  {m.sender} · {formatTime(m.created_at, lang)}
                </span>
                <span className="contact-msg-text">{snippet(m, t)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="contact-scroll">
          <div className="contact-hero">
            <div className="contact-avatar">
              {avatar ? <img src={avatar} alt="" /> : other.charAt(0).toUpperCase()}
            </div>
            <div className="contact-name">{other}</div>
            <div className="contact-sub">{t("chatWith")}</div>
            <button className="contact-change" onClick={onChangeMyPhoto}>
              {t("changeMyPhoto")}
            </button>
          </div>

          <div className="contact-tabs">
            <button className={tab === "media" ? "active" : ""} onClick={() => setTab("media")}>
              {t("media")} <span>{photos.length}</span>
            </button>
            <button className={tab === "links" ? "active" : ""} onClick={() => setTab("links")}>
              {t("links")} <span>{links.length}</span>
            </button>
            <button className={tab === "docs" ? "active" : ""} onClick={() => setTab("docs")}>
              {t("documents")} <span>{docs.length}</span>
            </button>
          </div>

          <div className="contact-panel">
            {tab === "media" &&
              (photos.length === 0 ? (
                <div className="contact-empty">{t("noMedia")}</div>
              ) : (
                <div className="media-grid">
                  {photos.map((m) => (
                    <button key={m.id} className="media-cell" onClick={() => onOpenImage(m.image_url)}>
                      <img src={m.image_url} alt="" />
                    </button>
                  ))}
                </div>
              ))}

            {tab === "links" &&
              (links.length === 0 ? (
                <div className="contact-empty">{t("noLinks")}</div>
              ) : (
                <div className="link-list">
                  {links.map((l, i) => (
                    <a key={`${l.id}-${i}`} className="link-row" href={l.url} target="_blank" rel="noreferrer">
                      <span className="link-url">{l.url.replace(/^https?:\/\//, "")}</span>
                      <span className="link-meta">
                        {l.sender} · {formatTime(l.at, lang)}
                      </span>
                    </a>
                  ))}
                </div>
              ))}

            {tab === "docs" && <div className="contact-empty">{t("noDocs")}</div>}
          </div>

          <button className="contact-row" onClick={() => setList("starred")}>
            <span className="row-icon">★</span>
            <span className="row-label">{t("starredMessages")}</span>
            <span className="row-count">{starredList.length}</span>
            <span className="row-chev">›</span>
          </button>

          <button className="contact-row" onClick={() => setList("pinned")}>
            <span className="row-icon">📌</span>
            <span className="row-label">{t("pinnedMessages")}</span>
            <span className="row-count">{pinnedList.length}</span>
            <span className="row-chev">›</span>
          </button>

          <div className="notes-card">
            <div className="notes-head">
              <span className="row-icon">✎</span>
              <span className="row-label">{t("notes")}</span>
              {savedAt && <span className="notes-saved">{t("saved")}</span>}
            </div>
            <textarea
              className="notes-input"
              value={draft}
              placeholder={t("notesPlaceholder")}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={saveNote}
              rows={4}
            />
            <button className="notes-save" onClick={saveNote}>
              {t("save")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
