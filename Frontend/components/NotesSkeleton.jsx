import "../src/NotesSkeleton.css";

// one entry per placeholder card: [title width, ...text line widths]
const CARDS = [
  ["55%", "100%", "90%", "80%", "60%"],
  ["45%", "80%", "100%", "60%", "90%"],
  ["62%", "90%", "100%", "40%"],
];
const SIDE_ROWS = [
  "100%",
  "100%",
  "100%",
  "-",
  "70%",
  "55%",
  "62%",
  "-",
  "80%",
  "65%",
]; // "-" = small heading

const Bar = ({ className = "", w }) => (
  <span className={`sk ${className}`} style={w ? { width: w } : undefined} />
);

function SkeletonCard({ title, lines }) {
  return (
    <div className="card sk-card">
      <div className="sk-body">
        <Bar className="sk-t" w={title} />
        {lines.map((w, i) => (
          <Bar key={i} className="sk-l" w={w} />
        ))}
      </div>
      <div className="sk-foot">
        <Bar className="sk-fd" />
        <Bar className="sk-fk" />
      </div>
    </div>
  );
}

function SkeletonSection({ nameWidth }) {
  return (
    <section>
      <div className="sk-sech">
        <Bar className="sk-ring" />
        <Bar className="sk-name" w={nameWidth} />
        <Bar className="sk-plus" />
      </div>
      <div className="grid">
        {CARDS.map(([title, ...lines], i) => (
          <SkeletonCard key={i} title={title} lines={lines} />
        ))}
      </div>
    </section>
  );
}

export default function NotesSkeleton({ sections = 2 }) {
  return (
    <div className="shell" role="status" aria-busy="true" aria-live="polite">
      <span className="sk-sr">Loading your notes…</span>

      <aside className="side sk-col" aria-hidden="true">
        {SIDE_ROWS.map((w, i) =>
          w === "-" ? (
            <Bar key={i} className="sk-head" />
          ) : (
            <div className="sk-row" key={i}>
              <Bar className="sk-ico" />
              <Bar className="sk-line" w={w} />
            </div>
          ),
        )}
      </aside>

      <main className="main" aria-hidden="true">
        <div className="mtop">
          <Bar className="sk-title" />
          <Bar className="sk-seg" />
          <Bar className="sk-btn" />
          <Bar className="sk-av" />
        </div>

        <div className="scroll">
          <Bar className="sk-hello" />
          <div className="sk-search">
            <Bar className="sk-ico" />
            <Bar className="sk-line" w="200px" />
          </div>
          {Array.from({ length: sections }, (_, i) => (
            <SkeletonSection key={i} nameWidth={i % 2 ? "90px" : "110px"} />
          ))}
        </div>
      </main>
    </div>
  );
}
