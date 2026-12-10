import React, { useEffect, useMemo, useRef, useState } from "react";
import { IconBackArrow, IconEmoji, IconSpinner } from "./icons.jsx";

const FILTERS = [
  { name: "Normal", css: "none" },
  { name: "Warm", css: "saturate(1.18) sepia(0.16)" },
  { name: "Cool", css: "saturate(1.1) hue-rotate(-14deg) brightness(1.03)" },
  { name: "Mono", css: "grayscale(1) contrast(1.06)" },
  { name: "Fade", css: "saturate(0.82) contrast(0.92) brightness(1.06)" },
  { name: "Vivid", css: "saturate(1.5) contrast(1.08)" },
];

const COLORS = ["#ffffff", "#111111", "#1a73e8", "#ff5b5b", "#ffd400", "#37c26a"];
const STICKERS = ["👍", "❤️", "😂", "🔥", "✨", "🎉"];
const CROP_RATIOS = [
  { key: "free", label: "Free", value: null },
  { key: "1:1", label: "1:1", value: 1 },
  { key: "4:5", label: "4:5", value: 0.8 },
  { key: "16:9", label: "16:9", value: 16 / 9 },
];

function roundIcon(children, active, onClick, label) {
  return (
    <button className={`pe-icon ${active ? "active" : ""}`} onClick={onClick} aria-label={label}>
      {children}
    </button>
  );
}

export default function PhotoEditor({ src, onCancel, onDone, t }) {
  const [img, setImg] = useState(null);
  const [rotate, setRotate] = useState(0);
  const [filter, setFilter] = useState(0);
  const [strokes, setStrokes] = useState([]);
  const [texts, setTexts] = useState([]);
  const [stickers, setStickers] = useState([]);
  const [tool, setTool] = useState(null); // pen | text | sticker | crop
  const [color, setColor] = useState(COLORS[2]);
  const [caption, setCaption] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 1, h: 1 });
  const [draftCrop, setDraftCrop] = useState(null);
  const [busy, setBusy] = useState(false);
  const [textDraft, setTextDraft] = useState("");
  const [hd, setHd] = useState(false);
  const [limit, setLimit] = useState(null);

  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const drawing = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const el = new Image();
    el.onload = () => setImg(el);
    el.src = src;
  }, [src]);

  const rotated = useMemo(() => {
    if (!img) return { w: 1, h: 1 };
    const swap = rotate % 180 !== 0;
    return { w: swap ? img.naturalHeight : img.naturalWidth, h: swap ? img.naturalWidth : img.naturalHeight };
  }, [img, rotate]);

  // ---- rendering: one function for the preview and for the exported file ----
  function paint(ctx, w, h) {
    if (!img) return;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = FILTERS[filter].css === "none" ? "none" : FILTERS[filter].css;
    const c = crop;
    const sx = c.x * rotated.w;
    const sy = c.y * rotated.h;
    const sw = c.w * rotated.w;
    const sh = c.h * rotated.h;
    // draw the rotated image into an offscreen buffer, then crop out of it
    const buf = document.createElement("canvas");
    buf.width = rotated.w;
    buf.height = rotated.h;
    const bctx = buf.getContext("2d");
    bctx.translate(rotated.w / 2, rotated.h / 2);
    bctx.rotate((rotate * Math.PI) / 180);
    bctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.drawImage(buf, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();

    strokes.forEach((s) => {
      if (!s || !s.points || s.points.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(2, s.width * w);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      s.points.forEach((p, i) => {
        const x = p.x * w;
        const y = p.y * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    texts.forEach((item) => {
      ctx.fillStyle = item.color;
      ctx.font = `600 ${Math.round(item.size * h)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = Math.max(2, item.size * h * 0.08);
      ctx.fillText(item.text, item.x * w, item.y * h);
      ctx.shadowBlur = 0;
    });

    stickers.forEach((item) => {
      ctx.font = `${Math.round(item.size * h)}px "Apple Color Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.emoji, item.x * w, item.y * h);
    });
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const wrap = wrapRef.current;
    const maxW = wrap.clientWidth;
    const maxH = wrap.clientHeight;
    const ratio = (crop.w * rotated.w) / (crop.h * rotated.h);
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    canvas.width = Math.round(w * 2);
    canvas.height = Math.round(h * 2);
    canvas.style.width = `${Math.round(w)}px`;
    canvas.style.height = `${Math.round(h)}px`;
    paint(canvas.getContext("2d"), canvas.width, canvas.height);
  }, [img, rotate, filter, strokes, texts, stickers, crop, rotated.w, rotated.h]);

  // ---- pointer handling ----
  function pos(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }

  function onDown(e) {
    if (tool === "crop") return;
    const p = pos(e);
    if (tool === "pen") {
      const stroke = { points: [p], color, width: 0.012 };
      drawing.current = stroke;
      setStrokes((prev) => [...prev, stroke]);
    } else {
      const hit = [...texts].reverse().find((item) => Math.abs(item.x - p.x) < 0.22 && Math.abs(item.y - p.y) < 0.06);
      if (hit) {
        drag.current = { kind: "text", id: hit.id };
        canvasRef.current.setPointerCapture(e.pointerId);
      }
      const sh = [...stickers].reverse().find((item) => Math.abs(item.x - p.x) < 0.12 && Math.abs(item.y - p.y) < 0.08);
      if (!hit && sh) {
        drag.current = { kind: "sticker", id: sh.id };
        canvasRef.current.setPointerCapture(e.pointerId);
      }
    }
  }

  function onMove(e) {
    if (tool === "crop") return;
    const p = pos(e);
    if (drawing.current) {
      const d = drawing.current;
      d.points.push(p);
      const snapshot = { ...d, points: [...d.points] };
      setStrokes((prev) => [...prev.slice(0, -1), snapshot]);
      return;
    }
    if (drag.current?.kind === "text") {
      setTexts((prev) => prev.map((it) => (it.id === drag.current.id ? { ...it, x: p.x, y: p.y } : it)));
    }
    if (drag.current?.kind === "sticker") {
      setStickers((prev) => prev.map((it) => (it.id === drag.current.id ? { ...it, x: p.x, y: p.y } : it)));
    }
  }

  function onUp() {
    drawing.current = null;
    drag.current = null;
  }

  function addText() {
    const value = textDraft.trim();
    if (!value) return;
    setTexts((prev) => [
      ...prev,
      { id: Date.now(), text: value, x: 0.5, y: 0.45, color, size: 0.075 },
    ]);
    setTextDraft("");
    setTool(null);
  }

  function addSticker(emoji) {
    setStickers((prev) => [...prev, { id: Date.now(), emoji, x: 0.5, y: 0.5, size: 0.16 }]);
    setTool(null);
  }

  function applyRatio(value) {
    if (!value) {
      setDraftCrop({ x: 0, y: 0, w: 1, h: 1 });
      return;
    }
    const imgRatio = rotated.w / rotated.h;
    let w = 1;
    let h = 1;
    if (imgRatio > value) w = value / imgRatio;
    else h = imgRatio / value;
    setDraftCrop({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  }

  async function exportAndSend() {
    setBusy(true);
    try {
      const scale = hd ? 2 : 1;
      const outW = Math.min(2000, Math.round(crop.w * rotated.w * scale));
      const outH = Math.min(2000, Math.round(crop.h * rotated.h * scale));
      const out = document.createElement("canvas");
      out.width = outW;
      out.height = outH;
      paint(out.getContext("2d"), outW, outH);
      const blob = await new Promise((resolve) => out.toBlob(resolve, "image/webp", 0.9));
      const file = new File([blob], "photo.webp", { type: "image/webp" });
      await onDone({ file, caption: caption.trim(), limit, hd });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pe-screen">
      <div className="pe-top">
        {roundIcon("✎", tool === "pen", () => setTool(tool === "pen" ? null : "pen"), "Draw")}
        {roundIcon("Aa", tool === "text", () => setTool(tool === "text" ? null : "text"), "Text")}
        {roundIcon(<IconEmoji size={22} />, tool === "sticker", () => setTool(tool === "sticker" ? null : "sticker"), "Sticker")}
        {roundIcon("⟳", false, () => setRotate((r) => (r + 90) % 360), "Rotate")}
        {roundIcon("⛶", tool === "crop", () => { setTool(tool === "crop" ? null : "crop"); setDraftCrop(crop); }, "Crop")}
        {roundIcon("HD", hd, () => setHd((v) => !v), "HD")}
        {roundIcon("⤓", false, () => {
          const out = document.createElement("canvas");
          out.width = Math.round(crop.w * rotated.w);
          out.height = Math.round(crop.h * rotated.h);
          paint(out.getContext("2d"), out.width, out.height);
          const a = document.createElement("a");
          a.href = out.toDataURL("image/webp", 0.92);
          a.download = "plane-photo.webp";
          a.click();
        }, "Save to device")}
        <button className="pe-close" onClick={onCancel} aria-label="Close">
          ✕
        </button>
      </div>

      {tool === "pen" && (
        <div className="pe-colors">
          {COLORS.map((c) => (
            <button
              key={c}
              className={`pe-color ${color === c ? "active" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={c}
            />
          ))}
          <button className="pe-undo" onClick={() => setStrokes((prev) => prev.slice(0, -1))}>
            Undo
          </button>
        </div>
      )}

      {tool === "text" && (
        <div className="pe-textbar">
          <input
            autoFocus
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            placeholder="Add text"
            onKeyDown={(e) => {
              if (e.key === "Enter") addText();
            }}
          />
          <button onClick={addText}>Add</button>
        </div>
      )}

      {tool === "sticker" && (
        <div className="pe-stickers">
          {STICKERS.map((s) => (
            <button key={s} onClick={() => addSticker(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      {tool === "crop" && (
        <div className="pe-cropratio">
          {CROP_RATIOS.map((r) => (
            <button key={r.key} onClick={() => applyRatio(r.value)}>
              {r.label}
            </button>
          ))}
          <button
            className="pe-cropdone"
            onClick={() => {
              if (draftCrop) setCrop(draftCrop);
              setTool(null);
            }}
          >
            Done
          </button>
        </div>
      )}

      <div className="pe-stage" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className={`pe-canvas tool-${tool || "none"}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
        />
        {tool === "crop" && draftCrop && (
          <div
            className="pe-crop-frame"
            style={{
              left: `${draftCrop.x * 100}%`,
              top: `${draftCrop.y * 100}%`,
              width: `${draftCrop.w * 100}%`,
              height: `${draftCrop.h * 100}%`,
            }}
          />
        )}
      </div>

      <div
        className="pe-filters-hint"
        onWheel={(e) => e.deltaY < 0 && setFiltersOpen(true)}
        onClick={() => setFiltersOpen(true)}
      >
        <span className="chev">^</span>
        <span>{t ? t("filtersHint") : "Swipe up for filters"}</span>
      </div>

      {filtersOpen && (
        <div className="pe-filters">
          {FILTERS.map((f, i) => (
            <button key={f.name} className={filter === i ? "active" : ""} onClick={() => setFilter(i)}>
              {f.name}
            </button>
          ))}
          <button className="pe-filters-close" onClick={() => setFiltersOpen(false)}>
            ✕
          </button>
        </div>
      )}

      <div className="pe-limits">
        {[{ k: "unlimited", l: t ? t("peNormal") : "Photo", v: null }, { k: "once", l: t ? t("peOnce") : "Once", v: 1 }, { k: "five", l: t ? t("peFive") : "5 times", v: 5 }].map((o) => (
          <button key={o.k} className={limit === o.v ? "active" : ""} onClick={() => setLimit(o.v)}>
            {o.l}
          </button>
        ))}
      </div>

      <div className="pe-bottom">
        <div className="pe-caption">
          <span className="pe-caption-icon">🖼</span>
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={t ? t("addCaption") : "Add a caption..."}
          />
        </div>
        <button className="pe-send" onClick={exportAndSend} disabled={busy} aria-label="Send">
          {busy ? <IconSpinner size={20} /> : "➤"}
        </button>
      </div>
    </div>
  );
}
