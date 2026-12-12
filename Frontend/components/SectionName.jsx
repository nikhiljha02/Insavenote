function SectionName({ name, editing, onStart, onCommit }) {
  if (!editing)
    return <b onDoubleClick={onStart} title="Double-click to rename" style={{ cursor: "text" }}>{name}</b>;
  return (
    <input
      className="rn" autoFocus defaultValue={name} maxLength={24} aria-label="Section name"
      onFocus={(e) => { e.target.select(); e.target.scrollIntoView({ block: "center" }); }}
      onBlur={(e) => onCommit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.target.blur();
        if (e.key === "Escape") { e.target.value = name; e.target.blur(); }
      }}
    />
  );
}

export default SectionName;
