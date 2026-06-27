const LORA = "'Lora', Georgia, serif";

const T = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  surface2: "#F9F7F3",
  border: "#EAE6DF",
  textPrimary: "#191512",
  textSecondary: "#8A8680",
  textMuted: "#B8B3AB",
  textFaint: "#C8C3BB",
  textGhost: "#D4CEC5",
  accent: "#D14B0A",
  accentBg: "#FEF2EA",
  accentBorder: "#F5D5BE",
};

type ActionType = "apply" | "refer" | "connect";

const ACTION_BADGE: Record<ActionType, { bg: string; color: string; border: string }> = {
  apply:   { bg: "#FEF2EA", color: "#D14B0A", border: "#F5D5BE" },
  refer:   { bg: "#EEF2FF", color: "#2563EB", border: "#C7D2FE" },
  connect: { bg: "#ECFDF5", color: "#059669", border: "#A7F3D0" },
};

const COLUMNS = [
  {
    id: "new", label: "NEW", borderColor: "#191512", labelColor: "#191512",
    jobs: [
      { company: "Dodo Payments", role: "Senior DevRel",  sentBy: "Harkirat", action: "apply" as ActionType,   date: "24 Jun" },
    ],
  },
  {
    id: "inprogress", label: "IN PROGRESS", borderColor: "#2563EB", labelColor: "#2563EB",
    jobs: [
      { company: "Anthropic",     role: "Dev Experience", sentBy: "Twitter",  action: "apply" as ActionType,   date: "21 Jun" },
    ],
  },
  {
    id: "applied", label: "APPLIED", borderColor: "#059669", labelColor: "#059669",
    jobs: [
      { company: "Polygon",       role: "DevRel Lead",    sentBy: "LinkedIn", action: "apply" as ActionType,   date: "18 Jun" },
    ],
  },
  {
    id: "followingup", label: "FOLLOWING UP", borderColor: "#D97706", labelColor: "#D97706",
    jobs: [
      { company: "Coinbase",      role: "Dev Advocate",   sentBy: "Priya",    action: "refer" as ActionType,   date: "15 Jun" },
    ],
  },
  {
    id: "done", label: "DONE", borderColor: "#D4CEC5", labelColor: "#C8C3BB",
    jobs: [
      { company: "ZKX",           role: "Community Lead", sentBy: "Discord",  action: "connect" as ActionType, date: "10 Jun", done: true },
    ],
  },
];

function JobCard({ company, role, sentBy, action, date, done }: {
  company: string; role: string; sentBy: string; action: ActionType; date: string; done?: boolean;
}) {
  const badge = ACTION_BADGE[action];
  return (
    <div style={{
      background: done ? T.surface2 : T.surface,
      border: `1px solid ${T.border}`,
      borderRadius: 10, padding: "14px 16px",
      boxShadow: "0 1px 4px rgba(25,21,18,0.05)",
      cursor: "pointer",
      opacity: done ? 0.6 : 1,
      marginBottom: 0,
    }}>
      <div style={{
        fontSize: 14, fontWeight: 600, color: T.textPrimary, marginBottom: 3,
        textDecoration: done ? "line-through" : "none",
        textDecorationColor: done ? "#D4CEC5" : "transparent",
      }}>
        {company}
      </div>
      <div style={{
        fontSize: 12, color: done ? "#C8C3BB" : "#A8A49E", marginBottom: 12,
      }}>
        {role}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, color: done ? "#D4CEC5" : T.textFaint }}>
          via {sentBy}
        </span>
        {done ? (
          <span style={{ fontSize: 10, color: "#C8C3BB", fontWeight: 600 }}>✓ done</span>
        ) : (
          <span style={{
            fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em",
            background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`,
            borderRadius: 5, padding: "2px 8px",
          }}>
            {action}
          </span>
        )}
      </div>
      <div style={{ fontSize: 11, color: T.textGhost, marginTop: 8 }}>{date}</div>
    </div>
  );
}

function Column({ col }: { col: typeof COLUMNS[0] }) {
  return (
    <div style={{ flex: "none", width: 224 }}>
      <div style={{
        borderBottom: `2px solid ${col.borderColor}`,
        paddingBottom: 11, marginBottom: 14,
        display: "flex", alignItems: "center", gap: 8,
      }}>
        <span style={{
          fontSize: 11, fontWeight: 600, textTransform: "uppercase",
          letterSpacing: "0.07em", color: col.labelColor,
        }}>
          {col.label}
        </span>
        <span style={{
          fontSize: 11, color: T.textMuted, background: "#F0EDE7",
          borderRadius: 3, padding: "1px 7px",
        }}>
          {col.jobs.length}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {col.jobs.map((job) => (
          <JobCard key={job.company} {...job} />
        ))}
      </div>
    </div>
  );
}

function Nav() {
  return (
    <nav style={{
      position: "fixed", top: 0, left: 0, right: 0, height: 60,
      background: "rgba(247,245,241,0.95)", backdropFilter: "blur(12px)",
      borderBottom: "1px solid #EAE6DF", zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 36px", fontFamily: LORA,
    }}>
      <span style={{ fontSize: 20, fontWeight: 700, color: T.textPrimary }}>
        nudge<span style={{ color: T.accent }}>.</span>
      </span>
      <button style={{
        background: T.accent, color: "#FFF", border: "none", borderRadius: 8,
        padding: "8px 18px", fontFamily: LORA, fontSize: 13, fontWeight: 700,
        cursor: "pointer",
      }}>
        + New Nudge
      </button>
    </nav>
  );
}

export function Board() {
  const newCount = COLUMNS[0].jobs.length;
  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: LORA }}>
      <Nav />
      <div style={{ padding: "96px 32px 80px", boxSizing: "border-box" }}>
        {/* Board header */}
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 28 }}>
          <h2 style={{
            fontSize: 22, fontWeight: 700, color: T.textPrimary,
            letterSpacing: "-0.6px", margin: 0,
          }}>Your opportunities</h2>
          <span style={{ fontSize: 13, color: "#C0BBAF" }}>{newCount} new</span>
        </div>

        {/* Kanban columns */}
        <div style={{ overflowX: "auto", paddingBottom: 24 }}>
          <div style={{ display: "flex", gap: 14, minWidth: "max-content" }}>
            {COLUMNS.map((col) => (
              <Column key={col.id} col={col} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
