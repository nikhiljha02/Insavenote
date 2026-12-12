import { useState } from "react";
import Icon from "./Icon";
import TagChip from "./TagChip";
import { ago } from "../data";

function Editor({ note, groups, locked, passwordRequired = false, onClose, onChange, onStar, onLock, onDelete, onUnlock }) {
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [err, setErr] = useState("");
  const [tag, setTag] = useState("");
  const submit = async () => { if (!(await onUnlock(pin))) { setErr("Incorrect PIN. Try again."); setPin(""); } };
  const addTag = () => {
    const t = tag.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (t && !note.tags.includes(t)) onChange({ tags: [...note.tags, t] });
    setTag("");
  };
  return (
    <>
      <div className="pbar">
        <button className="ib" onClick={onClose} aria-label="Close note"><Icon n="close" /></button>
        <span className="sp" />
        <button className={`ib${note.pinned ? " on" : ""}`} onClick={onStar} aria-label={note.pinned ? "Remove star" : "Star note"}><Icon n="star" c={note.pinned ? "f" : ""} /></button>
        <button className={`ib${note.locked ? " on" : ""}`} onClick={onLock} aria-label={note.locked ? "Remove lock" : "Lock note"}><Icon n={note.locked ? "lock" : "unlock"} /></button>
        <button className="ib" onClick={onDelete} aria-label="Delete note"><Icon n="trash" /></button>
      </div>
      {locked ? (
        <div className="lock">
          <div className="big"><Icon n="lock" /></div>
          <b>This note is locked</b><br />
          <small>{passwordRequired ? "Enter your password to open it." : "Enter your 4-digit PIN to open it."}</small>
          {passwordRequired ? (
            <button className="pri" onClick={onUnlock}>Enter password</button>
          ) : (
            <>
              <div className="password-reveal-wrap pin-reveal-wrap">
                <input
                  className="pin-field"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                  aria-label="PIN"
                  autoFocus
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                />
                <button
                  className="password-visibility-toggle"
                  type="button"
                  aria-label={showPin ? "Hide PIN" : "Show PIN"}
                  aria-pressed={showPin}
                  onClick={() => setShowPin((visible) => !visible)}
                >
                  {showPin ? "Hide" : "Show"}
                </button>
              </div>
              <div className="err">{err}</div>
              <button className="pri" onClick={submit}>Unlock</button>
            </>
          )}
        </div>
      ) : (
        <div className="pbody">
          <div className="chips">
            {groups.map((g) => (
              <button key={g.k} style={{ "--c": g.c }} aria-pressed={note.g === g.k} onClick={() => onChange({ g: g.k })}>{g.k}</button>
            ))}
          </div>
          <input className="title" placeholder="Title" aria-label="Note title" autoFocus={!note.title && !note.body}
            value={note.title} onChange={(e) => onChange({ title: e.target.value })} />
          <div className="meta">Edited {ago(note.t).toLowerCase()}</div>
          <div className="tagrow">
            {note.tags.map((t) => <TagChip key={t} t={t} onRemove={() => onChange({ tags: note.tags.filter((x) => x !== t) })} />)}
            <input placeholder="Add tag" aria-label="Add tag" value={tag} onChange={(e) => setTag(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }} />
          </div>
          <textarea className="text" placeholder="Start writing…" aria-label="Note body"
            value={note.body} onChange={(e) => onChange({ body: e.target.value })} />
        </div>
      )}
    </>
  );
}

export default Editor;
