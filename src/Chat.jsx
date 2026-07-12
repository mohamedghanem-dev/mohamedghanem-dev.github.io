import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { subscribePush } from "./push.js";

export default function Chat({ me, other, onLogout }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [otherOnline, setOtherOnline] = useState(false);
  const bottomRef = useRef(null);
  const isInstalled =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  // Load history
  useEffect(() => {
    let cancelled = false;
    supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!cancelled && data) setMessages(data);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Realtime new messages
  useEffect(() => {
    const channel = supabase
      .channel("messages-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new]);
          if (payload.new.sender === other) notifyIfHidden(payload.new);
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [other]);

  // Presence: who's online
  useEffect(() => {
    const channel = supabase.channel("presence-room", {
      config: { presence: { key: me } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOtherOnline(Boolean(state[other] && state[other].length > 0));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => supabase.removeChannel(channel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, other]);

  // Push notifications only when installed as an app
  useEffect(() => {
    if (isInstalled) subscribePush(me);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInstalled]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function notifyIfHidden(message) {
    if (document.visibilityState === "visible") return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    new Notification("plane", { body: message.content, icon: "/icon-192.png" });
  }

  async function sendMessage(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setText("");
    const { error } = await supabase.from("messages").insert({ sender: me, content });
    if (error) console.error(error);
  }

  return (
    <div className="screen chat-screen">
      <header className="chat-header">
        <div>
          <h2>{other}</h2>
          <span className={otherOnline ? "status online" : "status offline"}>
            {otherOnline ? "Online now" : "Offline"}
          </span>
        </div>
        <button className="logout-btn" onClick={onLogout}>
          Log out
        </button>
      </header>

      <div className="messages">
        {messages.map((m) => (
          <div key={m.id} className={m.sender === me ? "bubble mine" : "bubble theirs"}>
            {m.content}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form className="composer" onSubmit={sendMessage}>
        <input
          type="text"
          placeholder="Message"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
