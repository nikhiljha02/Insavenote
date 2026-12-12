import { tagColor } from "../data";

const TagChip = ({ t, onRemove }) => (
  <span className="tag">
    <i style={{ background: tagColor(t) }} />
    {t}
    {onRemove && <button onClick={onRemove} aria-label={`Remove tag ${t}`}>×</button>}
  </span>
);

export default TagChip;
