import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { compressToWebp } from "./image.js";
import { IconSpinner } from "./icons.jsx";

// Giphy beta key for the "Plane Chat" app on the instinctai-mail developer
// account. It is a public client key (rate limited to 100 calls/hour) and is
// meant to ship inside the app; set VITE_GIPHY_KEY to override it.
const GIPHY_KEY = import.meta.env.VITE_GIPHY_KEY || "H3wTjhQ2WcDkGpyi2syImySxdfOcRtPA";
const GIPHY = "https://api.giphy.com/v1/gifs";

export default function StickerPicker({ me, onSendSticker, onSendGif, onClose }) {
  const [tab, setTab] = useState("stickers");
  const [stickers, setStickers] = useState([]);
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState([]);
  const [loadingGifs, setLoadingGifs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    supabase
      .from("stickers")
      .select("*")
      .eq("owner", me)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setStickers(data);
      });
  }, [me]);

  useEffect(() => {
    if (tab !== "gifs") return;
    if (!GIPHY_KEY) return;
    let cancelled = false;
    setLoadingGifs(true);
    const term = query.trim();
    const url = term
      ? `${GIPHY}/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(term)}&limit=24&rating=pg-13&lang=en`
      : `${GIPHY}/trending?api_key=${GIPHY_KEY}&limit=24&rating=pg-13`;
    fetch(url)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setGifs(
          (json.data || []).map((g) => ({
            id: g.id,
            thumb: g.images?.fixed_width_small?.url || g.images?.fixed_height_small?.url,
            full: g.images?.original?.url,
          }))
        );
      })
      .catch(() => {
        if (!cancelled) setNote("GIF search is unreachable right now");
      })
      .finally(() => {
        if (!cancelled) setLoadingGifs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, query]);

  async function createSticker(file) {
    setSaving(true);
    setNote("");
    try {
      const { file: webp } = await compressToWebp(file, { maxDim: 512, maxBytes: 90 * 1024 });
      const path = `stickers/${me}/${Date.now()}.webp`;
      const { error: uploadError } = await supabase.storage
        .from("chat-images")
        .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from("chat-images").getPublicUrl(path);
      const { data, error } = await supabase
        .from("stickers")
        .insert({ owner: me, url: pub.publicUrl })
        .select()
        .single();
      if (error) throw error;
      setStickers((prev) => [data, ...prev]);
      setNote("Sticker added to your set");
    } catch (err) {
      console.error(err);
      setNote("Couldn't make that sticker");
    } finally {
      setSaving(false);
    }
  }

  async function removeSticker(sticker) {
    const ok = window.confirm("Remove this sticker from your set?");
    if (!ok) return;
    setStickers((prev) => prev.filter((s) => s.id !== sticker.id));
    await supabase.from("stickers").delete().eq("id", sticker.id);
  }

  return (
    <div className="sheet-layer" onClick={onClose}>
      <div className="sheet sticker-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sticker-tabs">
          <button className={`sticker-tab ${tab === "stickers" ? "active" : ""}`} onClick={() => setTab("stickers")}>
            Stickers
          </button>
          <button className={`sticker-tab ${tab === "gifs" ? "active" : ""}`} onClick={() => setTab("gifs")}>
            GIFs
          </button>
          <button className="sticker-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {tab === "stickers" ? (
          <>
            <div className="sticker-grid">
              <button
                className="sticker-tile add"
                onClick={() => fileRef.current?.click()}
                aria-label="Create a sticker"
              >
                {saving ? <IconSpinner size={18} /> : <span className="plus">+</span>}
                <span className="add-label">New</span>
              </button>
              {stickers.map((s) => (
                <button
                  key={s.id}
                  className="sticker-tile"
                  onClick={() => onSendSticker(s.url)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    removeSticker(s);
                  }}
                  title="Tap to send · long-press to remove"
                >
                  <img src={s.url} alt="" />
                </button>
              ))}
            </div>
            {stickers.length === 0 && !saving && (
              <p className="sticker-hint">
                No stickers yet. Tap <strong>New</strong> to turn a photo into a sticker, or hold any sticker in the chat
                and save it.
              </p>
            )}
            {note && <p className="sticker-note">{note}</p>}
          </>
        ) : (
          <>
            <div className="gif-search">
              <input
                type="search"
                placeholder="Search GIFs"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {!GIPHY_KEY ? (
              <div className="gif-empty">
                <strong>GIF search needs a Giphy key.</strong>
                <span>Add it once and this tab fills with real results.</span>
              </div>
            ) : loadingGifs ? (
              <div className="gif-empty">
                <IconSpinner size={20} />
              </div>
            ) : (
              <div className="gif-grid">
                {gifs.map((g) => (
                  <button key={g.id} className="gif-tile" onClick={() => onSendGif(g.full)}>
                    <img src={g.thumb} alt="" loading="lazy" />
                  </button>
                ))}
                {gifs.length === 0 && !loadingGifs && <div className="gif-empty">No GIFs for that search.</div>}
              </div>
            )}
          </>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) createSticker(f);
          }}
        />
      </div>
    </div>
  );
}
