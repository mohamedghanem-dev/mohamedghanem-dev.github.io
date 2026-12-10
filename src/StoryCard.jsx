import React, { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { IconBackArrow } from "./icons.jsx";
import { formatTime } from "./MessageBubble.jsx";

const DEFAULTS = ["My birth date", "Your date of birth"];

export default function StoryCard({ me, other, lang, t, onClose }) {
  const conv = [me, other].sort().join(":");
  const [fields, setFields] = useState([]);
  const [notes, setNotes] = useState([]);
  const [editing, setEditing] = useState(null);
  const [names, setNames] = useState({});
  const [editingName, setEditingName] = useState(null);
  const [editingNote, setEditingNote] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const seeded = useRef(false);

  const load = useCallback(async () => {
    const [f, n, nm] = await Promise.all([
      supabase.from("story_fields").select("*").eq("conversation", conv).order("position", { ascending: true }),
      supabase.from("story_notes").select("*").eq("conversation", conv).order("created_at", { ascending: true }),
      supabase.from("story_names").select("*").eq("conversation", conv),
    ]);
    const nameMap = {};
    (nm.data || []).forEach((row) => {
      nameMap[row.owner] = row.name;
    });
    setNames(nameMap);
    let rows = f.data || [];
    if (rows.length === 0 && !seeded.current) {
      seeded.current = true;
      const seeds = DEFAULTS.map((label, i) => ({
        conversation: conv,
        label,
        value: "",
        created_by: me,
        position: i,
      }));
      const { data: created } = await supabase.from("story_fields").insert(seeds);
      rows = created || seeds;
    }
    setFields(rows);
    setNotes(n.data || []);
  }, [conv, me]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel(`story-${conv}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "story_fields" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "story_notes" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "story_names" }, load)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [conv, load]);

  async function saveField({ id, label, value, position }) {
    const cleanLabel = label.trim();
    if (!cleanLabel) return;
    setBusy(true);
    try {
      if (id) {
        await supabase.from("story_fields").update({ label: cleanLabel, value, updated_at: new Date().toISOString() }).eq("id", id);
      } else {
        await supabase.from("story_fields").insert({
          conversation: conv,
          label: cleanLabel,
          value,
          created_by: me,
          position: fields.length,
        });
      }
      setEditing(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeField(field) {
    setBusy(true);
    try {
      await supabase.from("story_fields").delete().eq("id", field.id);
      setEditing(null);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function saveName() {
    const value = (editingName?.name || "").trim();
    if (!value) return;
    await supabase
      .from("story_names")
      .upsert({ owner: editingName.who, conversation: conv, name: value, updated_at: new Date().toISOString() }, { onConflict: "conversation,owner" });
    setEditingName(null);
    await load();
  }

  async function addNote() {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    await supabase.from("story_notes").insert({ conversation: conv, body, author: me });
    await load();
  }

  async function saveNoteEdit() {
    const body = editingNote.body.trim();
    if (!body) return;
    await supabase.from("story_notes").update({ body, updated_at: new Date().toISOString() }).eq("id", editingNote.id);
    setEditingNote(null);
    await load();
  }

  async function removeNote(note) {
    await supabase.from("story_notes").delete().eq("id", note.id);
    setEditingNote(null);
    await load();
  }

  return (
    <div className="story-screen">
      <header className="chat-header contact-header">
        <button className="icon-btn" onClick={onClose} aria-label="Back">
          <IconBackArrow />
        </button>
        <h2 className="contact-title">{t("storyCard")}</h2>
      </header>

      <div className="story-scroll">
        <div className="story-card">
          <div className="story-card-head">
            <span className="story-faces">
              <span>{me.charAt(0).toUpperCase()}</span>
              <span>{other.charAt(0).toUpperCase()}</span>
            </span>
            <span className="story-card-headtext">
              <b>{t("sharedCard")}</b>
              <span className="story-names">
                <button className="story-name" onClick={() => setEditingName({ who: me, name: names[me] || me })}>
                  {names[me] || me}
                </button>
                <span className="story-name-dot">·</span>
                <button className="story-name" onClick={() => setEditingName({ who: other, name: names[other] || other })}>
                  {names[other] || other}
                </button>
              </span>
            </span>
            <span className="story-pin">📌</span>
          </div>

          {fields.map((f) => (
            <button key={f.id} className="story-field" onClick={() => setEditing({ ...f })}>
              <span className="story-field-main">
                <span className="story-field-label">{f.label}</span>
                <span className={`story-field-value ${f.value ? "" : "empty"}`}>{f.value || t("tapToFill")}</span>
              </span>
              <span className="story-field-chev">›</span>
            </button>
          ))}

          <button className="story-add" onClick={() => setEditing({ id: null, label: "", value: "" })}>
            + {t("addField")}
          </button>
        </div>

        <div className="story-feed">
          <div className="story-feed-head">{t("storyFeed")}</div>
          {notes.length === 0 && <div className="contact-empty">{t("noStoryNotes")}</div>}
          {notes.map((n) => (
            <div className="story-note" key={n.id}>
              <div className="story-note-top">
                <span className="story-note-avatar">{n.author.charAt(0).toUpperCase()}</span>
                <b>{n.author}</b>
                <span>{formatTime(n.created_at, lang)}</span>
              </div>
              {editingNote?.id === n.id ? (
                <div className="story-note-edit">
                  <input
                    value={editingNote.body}
                    onChange={(e) => setEditingNote({ ...editingNote, body: e.target.value })}
                  />
                  <button onClick={saveNoteEdit}>{t("save")}</button>
                </div>
              ) : (
                <div className="story-note-body">{n.body}</div>
              )}
              {n.author === me && editingNote?.id !== n.id && (
                <div className="story-note-actions">
                  <button onClick={() => setEditingNote({ ...n })}>{t("edit")}</button>
                  <button onClick={() => removeNote(n)}>{t("delete")}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="story-composer">
        <input
          value={draft}
          placeholder={t("addToStory")}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addNote();
          }}
        />
        <button onClick={addNote} aria-label={t("send")}>
          ➤
        </button>
      </div>

      {editingName && (
        <div className="sheet-layer" onClick={() => setEditingName(null)}>
          <div className="sheet story-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">{t("editName")}</div>
            <label className="story-input">
              <span>{t("nameOnCard")}</span>
              <input
                value={editingName.name}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setEditingName({ ...editingName, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveName();
                }}
              />
            </label>
            <button className="story-save" onClick={saveName}>
              {t("save")}
            </button>
          </div>
        </div>
      )}

      {editing && (
        <div className="sheet-layer" onClick={() => setEditing(null)}>
          <div className="sheet story-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">{editing.id ? t("editField") : t("addField")}</div>
            <label className="story-input">
              <span>{t("fieldLabel")}</span>
              <input value={editing.label} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
            </label>
            <label className="story-input">
              <span>{t("fieldValue")}</span>
              <input
                value={editing.value}
                onFocus={(e) => e.target.select()}
                placeholder={t("fieldValueHint")}
                onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              />
            </label>
            <button className="story-save" disabled={busy} onClick={() => saveField(editing)}>
              {t("save")}
            </button>
            {editing.id && (
              <button className="story-delete" disabled={busy} onClick={() => removeField(editing)}>
                {t("deleteField")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
