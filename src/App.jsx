import React, { useEffect, useState } from "react";
import Login from "./Login.jsx";
import Chat from "./Chat.jsx";

const SESSION_KEY = "plane_session";
const OTHER_USER = { lion: "cat", cat: "lion" };

export default function App() {
  const [session, setSession] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) {
      try {
        setSession(JSON.parse(saved));
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  function handleLogin(username) {
    const s = { username, other: OTHER_USER[username] };
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    setSession(s);
  }

  function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }

  if (!session) return <Login onLogin={handleLogin} />;
  return <Chat me={session.username} other={session.other} onLogout={handleLogout} />;
}
