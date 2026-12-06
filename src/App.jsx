import React, { useEffect, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { usernameFromEmail } from "./auth.js";
import Login from "./Login.jsx";
import Chat from "./Chat.jsx";

const OTHER_USER = { lion: "cat", cat: "lion" };

function sessionFrom(authSession) {
  const username = usernameFromEmail(authSession?.user?.email);
  if (!username || !OTHER_USER[username]) return null;
  return { username, other: OTHER_USER[username] };
}

export default function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    // Drop the old client-side flag: it said "signed in" without a token.
    localStorage.removeItem("plane_session");

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(sessionFrom(data.session));
      setChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setSession(sessionFrom(authSession));
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  function handleLogin(username) {
    setSession({ username, other: OTHER_USER[username] });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
  }

  if (checking) return null;
  if (!session) return <Login onLogin={handleLogin} />;
  return <Chat me={session.username} other={session.other} onLogout={handleLogout} />;
}
