import Icon from "./Icon";
import TagChip from "./TagChip";
import { ago } from "../data";

function NoteCard({ n, g, hidden, onOpen, onMenu }) {
  return (
    <article
      className="card" tabIndex={0} role="button" style={{ "--c": g.c }}
      aria-label={`Open ${n.title || "Untitled"}`}
      onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}
    >
      <div className="cb">
        <h4>{n.pinned && <Icon n="star" c="f st" />}{n.title || "Untitled"}</h4>
        {hidden ? (
          <>
            <div className="pv blur">Hidden until you unlock this note with your PIN. The content stays private.</div>
            <div className="lk"><Icon n="lock" />Locked</div>
          </>
        ) : (
          <div className="pv">{n.body || "No content yet"}</div>
        )}
      </div>
      <div className="ft">
        <div className="ctags">{n.tags.map((t) => <TagChip key={t} t={t} />)}</div>
        <div className="fr">
          <span>{ago(n.t)}</span>
          <button className="kb" onClick={onMenu} aria-label="Note actions"><Icon n="dots" c="f" /></button>
        </div>
      </div>
    </article>
  );
}

export default NoteCard;
