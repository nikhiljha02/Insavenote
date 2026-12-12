import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiUrl } from "../src/api.js";

const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,12}$/;

function PasswordPopUp({ mode, intent = mode, noteId, onClose, onSuccess }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const passwordRef = useRef(null);
  const isLocking = mode === "lock";
  const isDeleting = intent === "delete";
  const isRemovingLock = intent === "remove-lock";

  useEffect(() => {
    passwordRef.current?.focus();

    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !loading) onClose();
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [loading, onClose]);

  const submitPassword = async (event) => {
    event.preventDefault();
    setError("");

    if (!password.trim()) {
      setError("Enter a password to continue.");
      passwordRef.current?.focus();
      return;
    }
    if (isLocking && !passwordRegex.test(password)) {
      setError(
        "Password must be 8–12 characters with uppercase and lowercase letters, a number, and a special character. Spaces are not allowed.",
      );
      passwordRef.current?.focus();
      return;
    }
    if (isLocking && password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(apiUrl(`/note/${mode}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          noteId,
          ...(isLocking || !/^\d{4}$/.test(password)
            ? { password }
            : { pin: password }),
          ...(isRemovingLock && { removeLock: true }),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Could not ${mode} this note.`);
      }

      await onSuccess(data);
    } catch (requestError) {
      setError(
        requestError.message || "Could not reach the server. Try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgetPassword = async () => {
    setError("");
    setResetMessage("");
    setLoading(true);
    setSendingReset(true);

    try {
      const response = await fetch(apiUrl("/note/forget-password"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ noteId }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Could not send a password reset link.",
        );
      }
      setResetMessage(
        data.message || "A reset link has been sent to your account email.",
      );
    } catch (requestError) {
      setError(
        requestError.message || "Could not reach the server. Try again.",
      );
    } finally {
      setSendingReset(false);
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="password-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        className="password-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-modal-title"
        aria-describedby="password-modal-description"
      >
        <button
          className="password-modal-close"
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Close password dialog"
        >
          &times;
        </button>

        <div className="password-modal-icon" aria-hidden="true">
          <i className={`fas ${isLocking ? "fa-lock" : "fa-unlock-alt"}`} />
        </div>
        <p className="password-modal-eyebrow">PRIVATE NOTE</p>
        <h2 id="password-modal-title">
          {isLocking
            ? "Lock this note"
            : isDeleting
              ? "Unlock to delete"
              : isRemovingLock
                ? "Remove note password"
                : "Unlock your note"}
        </h2>
        <p
          className="password-modal-description"
          id="password-modal-description"
        >
          {isLocking
            ? "Choose an 8–12-character password with uppercase and lowercase letters, a number, and a special character."
            : isDeleting
              ? "Enter this note’s password to confirm deletion."
              : isRemovingLock
                ? "Enter this note’s password to remove its protection."
                : "Enter the password you used to protect this note."}
        </p>

        <form onSubmit={submitPassword}>
          <label className="password-field-label" htmlFor="note-password">
            Password
          </label>
          <div className="password-reveal-wrap">
            <input
              ref={passwordRef}
              id="note-password"
              className="password-field"
              type={showPassword ? "text" : "password"}
              value={password}
              minLength={isLocking ? 8 : undefined}
              maxLength={isLocking ? 12 : undefined}
              placeholder={isLocking ? "Use a strong password" : "Enter your password"}
              autoComplete={isLocking ? "new-password" : "current-password"}
              onChange={(event) => {
                setPassword(event.currentTarget.value);
                setError("");
              }}
              disabled={loading}
              required
            />
            <button
              className="password-visibility-toggle"
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {!isLocking && !isDeleting && !isRemovingLock && (
            <button
              className="password-forgot"
              type="button"
              onClick={handleForgetPassword}
              disabled={loading}
            >
              {sendingReset
                ? "Sending reset link…"
                : resetMessage
                  ? "Send another reset link"
                  : "Forgot password?"}
            </button>
          )}

          {resetMessage && (
            <p className="password-reset-success" role="status">
              {resetMessage}
            </p>
          )}

          {isLocking && (
            <>
              <label
                className="password-field-label"
                htmlFor="note-password-confirm"
              >
                Confirm password
              </label>
              <div className="password-reveal-wrap">
                <input
                  id="note-password-confirm"
                  className="password-field"
                  type={showConfirmation ? "text" : "password"}
                  value={confirmation}
                  minLength={8}
                  maxLength={12}
                  autoComplete="new-password"
                  onChange={(event) => {
                    setConfirmation(event.currentTarget.value);
                    setError("");
                  }}
                  disabled={loading}
                  required
                />
                <button
                  className="password-visibility-toggle"
                  type="button"
                  aria-label={showConfirmation ? "Hide confirmation password" : "Show confirmation password"}
                  aria-pressed={showConfirmation}
                  onClick={() => setShowConfirmation((visible) => !visible)}
                >
                  {showConfirmation ? "Hide" : "Show"}
                </button>
              </div>
            </>
          )}

          {error && (
            <p className="password-modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="password-modal-actions">
            <button
              className="password-modal-cancel"
              type="button"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              className="password-modal-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Please wait…"
                : isLocking
                  ? "Lock note"
                  : isDeleting
                    ? "Unlock and delete"
                    : isRemovingLock
                      ? "Remove password"
                      : "Unlock note"}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}

export default PasswordPopUp;
