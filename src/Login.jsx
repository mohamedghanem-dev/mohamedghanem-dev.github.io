import React, { useState } from "react";
import { supabase } from "./supabaseClient.js";
import { emailForUsername } from "./auth.js";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const uname = username.trim().toLowerCase();
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: emailForUsername(uname),
      password,
    });

    setLoading(false);

    if (authError || !data?.session) {
      setError("Wrong username or password.");
      return;
    }

    onLogin(uname);
  }

  return (
    <div className="screen login-screen">
      <div className="login-card">
        <img src="/icon-192.png" alt="plane" className="login-icon" />
        <h1>plane</h1>
        <p className="login-eyebrow">Boarding pass required</p>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error && <p className="error-text">{error}</p>}
          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
