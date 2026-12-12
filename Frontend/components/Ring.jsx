const Ring = ({ g }) => (
  <svg className="ring" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="8.5" fill="none" stroke={g.c} strokeWidth="2.4" strokeDasharray={g.r === "dash" ? "2.6 3.6" : undefined} />
    {g.r === "half" && <path d="M12 5a7 7 0 010 14z" fill={g.c} />}
  </svg>
);

export default Ring;
