const BG = "#0D0D0D";
const SURFACE = "#1A1A1A";
const ACCENT = "#C8FF00";
const TEXT = "#F2F2F2";
const MUTED = "#666";
const SUCCESS = "#4ADE80";
const MONO = '"Fira Code", "Fira Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';

type ActionType = "apply" | "connect" | "refer";

const ACTION_COLORS: Record<ActionType, { bg: string; text: string }> = {
  apply:   { bg: "#0f1f3a", text: "#60a5fa" },
  connect: { bg: "#1a0e2e", text: "#c084fc" },
  refer:   { bg: "#0e2215", text: "#4ADE80" },
};

interface Job {
  id: string;
  company: string;
  role: string;
  via: string;
  action: ActionType;
  done?: boolean;
}

const COLUMNS: { id: string; label: string; jobs: Job[] }[] = [
  {
    id: "new",
    label: "New",
    jobs: [
      { id: "j1", company: "Dodo Payments", role: "Senior DevRel", via: "Harkirat", action: "connect" },
      { id: "j2", company: "Anthropic", role: "Developer Relations", via: "Twitter", action: "apply" },
    ],
  },
  {
    id: "inprogress",
    label: "In Progress",
    jobs: [
      { id: "j3", company: "Polygon", role: "DevRel Engineer", via: "LinkedIn", action: "apply" },
    ],
  },
  {
    id: "applied",
    label: "Applied",
    jobs: [
      { id: "j4", company: "ZKX", role: "Head of DevRel", via: "Preethi", action: "refer" },
    ],
  },
  {
    id: "done",
    label: "Done",
    jobs: [
      { id: "j5", company: "Linear", role: "Product Manager", via: "Slack", action: "apply", done: true },
    ],
  },
];

function JobCard({ job }: { job: Job }) {
  const ac = ACTION_COLORS[job.action];
  return (
    <div
      style={{
        background: job.done ? "#111" : SURFACE,
        border: "1px solid #222",
        borderRadius: 8,
        padding: "14px 14px",
        marginBottom: 10,
        opacity: job.done ? 0.55 : 1,
        position: "relative",
      }}
    >
      {/* Drag handle hint */}
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          display: "flex",
          flexDirection: "column",
          gap: 3,
        }}
      >
        {[0, 1].map((i) => (
          <div key={i} style={{ display: "flex", gap: 3 }}>
            {[0, 1].map((j) => (
              <div
                key={j}
                style={{ width: 3, height: 3, borderRadius: "50%", background: "#333" }}
              />
            ))}
          </div>
        ))}
      </div>

      <div style={{ paddingRight: 24 }}>
        <div
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: job.done ? MUTED : TEXT,
            marginBottom: 2,
            letterSpacing: "-0.2px",
          }}
        >
          {job.company}
          {job.done && (
            <span style={{ marginLeft: 8, color: SUCCESS, fontSize: 12 }}>✓</span>
          )}
        </div>
        <div style={{ fontSize: 13, color: MUTED, marginBottom: 10 }}>
          {job.role}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 11, color: "#444" }}>via {job.via}</span>
          <span
            style={{
              fontSize: 11,
              color: ac.text,
              background: ac.bg,
              borderRadius: 4,
              padding: "2px 7px",
              letterSpacing: "0.04em",
              marginLeft: "auto",
            }}
          >
            {job.action}
          </span>
        </div>
      </div>
    </div>
  );
}

function Column({ col }: { col: typeof COLUMNS[number] }) {
  const isNew = col.id === "new";
  return (
    <div style={{ flex: "0 0 220px", minWidth: 220 }}>
      {/* Column header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 14,
          paddingBottom: 12,
          borderBottom: "1px solid #1e1e1e",
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: isNew ? TEXT : MUTED,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          {col.label}
        </span>
        <span
          style={{
            fontSize: 11,
            color: isNew ? "#0D0D0D" : "#333",
            background: isNew ? ACCENT : "#1e1e1e",
            borderRadius: 10,
            padding: "1px 7px",
            fontWeight: 700,
          }}
        >
          {col.jobs.length}
        </span>
      </div>

      {/* Cards */}
      {col.jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}

      {/* Add new (only on New column) */}
      {isNew && (
        <button
          style={{
            background: "transparent",
            border: "1px dashed #222",
            borderRadius: 8,
            padding: "10px 14px",
            width: "100%",
            textAlign: "left",
            fontSize: 13,
            color: "#333",
            fontFamily: MONO,
            fontVariantLigatures: "none",
            cursor: "pointer",
          }}
        >
          + Add opportunity
        </button>
      )}
    </div>
  );
}

export function Board() {
  return (
    <div
      style={{
        background: BG,
        minHeight: "100vh",
        fontFamily: MONO,
        fontVariantLigatures: "none",
        color: TEXT,
        boxSizing: "border-box",
      }}
    >
      {/* Top bar */}
      <div
        style={{
          padding: "24px 28px 20px",
          borderBottom: "1px solid #1a1a1a",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.5px" }}>
            nudge<span style={{ color: ACCENT }}>.</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 20, fontSize: 13, color: MUTED }}>
          <span style={{ color: ACCENT, cursor: "pointer" }}>Board</span>
          <span style={{ cursor: "pointer" }}>New nudge</span>
        </div>
      </div>

      {/* Board scroll area */}
      <div
        style={{
          padding: "28px",
          overflowX: "auto",
        }}
      >
        <div style={{ display: "flex", gap: 20, minWidth: "max-content" }}>
          {COLUMNS.map((col) => (
            <Column key={col.id} col={col} />
          ))}
        </div>
      </div>

      {/* Resume todo strip at bottom */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          background: "#111",
          borderTop: "1px solid #1e1e1e",
          padding: "12px 28px",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span style={{ fontSize: 12, color: "#333", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          Resume todos
        </span>
        <div style={{ display: "flex", gap: 10, flex: 1, overflowX: "auto" }}>
          {["DevRel at Dodo Payments", "DevRel at Anthropic", "DevRel at Polygon"].map((item) => (
            <span
              key={item}
              style={{
                fontSize: 12,
                color: MUTED,
                background: SURFACE,
                border: "1px solid #222",
                borderRadius: 4,
                padding: "4px 10px",
                whiteSpace: "nowrap",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span style={{ width: 10, height: 10, border: "1px solid #333", borderRadius: 2, display: "inline-block" }} />
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
