import { useEffect, useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../src/context/AuthContext";
import { apiUrl } from "../src/api.js";

function GoogleLogIn({ open, onClose }) {
  const [error, setError] = useState("");
  const { login } = useAuth();

  // clear any old error each time the popup is opened
  useEffect(() => {
    if (open) setError("");
  }, [open]);

  // close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleGoogleSuccess(response) {
    setError("");
    try {
      const res = await fetch(apiUrl("/api/auth/google"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential }),
      });
      const data = await res.json();
      console.log("Google login response:", data);
      if (!res.ok) throw new Error(data.message || "Google login failed");

      login({
        email: data.user.email?.trim(),
        name: data.user.name,
        picture: data.user.picture,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Google login failed");
    }
  }

  return (
    <div className="auth-overlay active" onClick={onClose}>
      <div
        className="auth-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close-auth" aria-label="Close" onClick={onClose}>
          &times;
        </button>

        <img
          className="auth-popup-logo"
          src="https://i.ibb.co/NgKRYhFk/insavenote-high-resolution-logo.png"
          alt="insavenote-high-resolution-logo"
        />
        <h2 id="auth-title">Sign in to your account</h2>

        <div className="google-login">
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => setError("Google sign-in failed.")}
          />
        </div>

        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default GoogleLogIn;
