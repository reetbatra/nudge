const BG = "#0D0D0D";
const SURFACE = "#1A1A1A";
const OUTPUT_BG = "#222";
const ACCENT = "#C8FF00";
const TEXT = "#F2F2F2";
const MUTED = "#666";
const SUCCESS = "#4ADE80";
const WARNING = "#FACC15";
const MONO = '"Fira Code", "Fira Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';

function CopyButton({ label = "Copy" }: { label?: string }) {
  return (
    <button
      style={{
        background: "transparent",
        border: "1px solid #333",
        borderRadius: 5,
        padding: "5px 12px",
        fontSize: 12,
        color: MUTED,
        fontFamily: MONO,
        fontVariantLigatures: "none",
        cursor: "pointer",
        letterSpacing: "0.04em",
      }}
    >
      {label}
    </button>
  );
}

function MessageCard({
  label,
  badge,
  message,
}: {
  label: string;
  badge: string;
  message: string;
}) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 13, color: MUTED, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {label}
          </span>
          <span
            style={{
              fontSize: 11,
              color: "#555",
              background: "#1e1e1e",
              border: "1px solid #2a2a2a",
              borderRadius: 4,
              padding: "2px 7px",
              letterSpacing: "0.04em",
            }}
          >
            {badge}
          </span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <CopyButton label="Copy" />
          <CopyButton label="Edit" />
        </div>
      </div>
      <div
        style={{
          background: OUTPUT_BG,
          border: "1px solid #2a2a2a",
          borderRadius: 8,
          padding: "16px 18px",
          fontSize: 14,
          color: "#d0d0d0",
          lineHeight: 1.7,
          fontFamily: MONO,
          fontVariantLigatures: "none",
          position: "relative",
        }}
      >
        {message}
        <span
          style={{
            display: "inline-block",
            width: 2,
            height: "1em",
            background: ACCENT,
            marginLeft: 2,
            verticalAlign: "text-bottom",
            opacity: 0.8,
          }}
        />
      </div>
    </div>
  );
}

export function Kit() {
  const followUpDate = "4 Jul 2026";

  return (
    <div
      style={{
        background: BG,
        minHeight: "100vh",
        fontFamily: MONO,
        fontVariantLigatures: "none",
        color: TEXT,
        padding: "32px",
        boxSizing: "border-box",
        maxWidth: 520,
        margin: "0 auto",
      }}
    >
      {/* Top nav */}
      <div style={{ display: "flex", alignItems: "flex-start", gap: 16, marginBottom: 36 }}>
        <button
          style={{
            background: "transparent",
            border: "none",
            color: MUTED,
            fontFamily: MONO,
            fontSize: 14,
            cursor: "pointer",
            padding: 0,
            marginTop: 3,
            whiteSpace: "nowrap",
          }}
        >
          ← Back
        </button>
        <div>
          <h1
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: TEXT,
              margin: 0,
              lineHeight: 1.3,
              letterSpacing: "-0.3px",
            }}
          >
            Senior DevRel at Dodo Payments
          </h1>
          <p style={{ fontSize: 13, color: MUTED, margin: "4px 0 0" }}>
            Sent by Harkirat · via Twitter ·{" "}
            <span
              style={{
                color: "#4ADE80",
                background: "#0e2a1a",
                borderRadius: 4,
                padding: "1px 6px",
                fontSize: 11,
                letterSpacing: "0.04em",
              }}
            >
              connect
            </span>
          </p>
        </div>
      </div>

      {/* Cold Outreach */}
      <MessageCard
        label="Cold Outreach"
        badge="to hiring manager"
        message={`Hi Raahul,\n\nI saw the DevRel opening at Dodo and it's exactly what I've been building toward. I've shipped developer content for fintech APIs, run workshops at PyCon India, and built a small community around payment infra tooling.\n\nWorth a 20-minute call?`}
      />

      {/* Referral Ask */}
      <MessageCard
        label="Referral Ask"
        badge="via Harkirat"
        message={`Hey Harkirat — thanks for the nudge on the Dodo DevRel role. Would you be open to putting in a quick word? Even a line to the hiring manager would help a lot.\n\nNo pressure at all if timing's off.`}
      />

      {/* Resume Todo */}
      <div
        style={{
          background: SURFACE,
          border: "1px solid #2a2a2a",
          borderRadius: 8,
          padding: "14px 18px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            width: 18,
            height: 18,
            border: "1.5px solid #333",
            borderRadius: 4,
            flexShrink: 0,
          }}
        />
        <div>
          <span style={{ fontSize: 13, color: MUTED, textTransform: "uppercase", letterSpacing: "0.08em", display: "block", marginBottom: 2 }}>
            Resume todo
          </span>
          <span style={{ fontSize: 14, color: "#ccc" }}>
            Make resume for DevRel at Dodo Payments
          </span>
        </div>
      </div>

      {/* Follow-up */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 36,
          padding: "12px 16px",
          background: "#1a1500",
          border: "1px solid #332900",
          borderRadius: 8,
        }}
      >
        <span style={{ fontSize: 14, color: WARNING }}>
          Follow up on: {followUpDate}
        </span>
        <span style={{ fontSize: 12, color: "#5a4a00", marginLeft: "auto" }}>
          7 days
        </span>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 12 }}>
        <button
          style={{
            flex: 1,
            background: SUCCESS,
            color: "#0D0D0D",
            border: "none",
            borderRadius: 8,
            padding: "14px 20px",
            fontSize: 14,
            fontWeight: 700,
            fontFamily: MONO,
            fontVariantLigatures: "none",
            cursor: "pointer",
          }}
        >
          Mark as Applied
        </button>
        <button
          style={{
            flex: 1,
            background: "transparent",
            color: MUTED,
            border: "1px solid #2a2a2a",
            borderRadius: 8,
            padding: "14px 20px",
            fontSize: 14,
            fontFamily: MONO,
            fontVariantLigatures: "none",
            cursor: "pointer",
          }}
        >
          Save for later
        </button>
      </div>
    </div>
  );
}
