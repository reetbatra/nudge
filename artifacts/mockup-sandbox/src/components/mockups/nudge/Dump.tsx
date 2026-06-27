const BG = "#0D0D0D";
const SURFACE = "#1A1A1A";
const ACCENT = "#C8FF00";
const TEXT = "#F2F2F2";
const MUTED = "#666";
const MONO = '"Fira Code", "Fira Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace';

export function Dump() {
  return (
    <div
      style={{
        background: BG,
        minHeight: "100vh",
        fontFamily: MONO,
        fontVariantLigatures: "none",
        color: TEXT,
        padding: "48px 32px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        maxWidth: 520,
        margin: "0 auto",
      }}
    >
      {/* Wordmark */}
      <div style={{ marginBottom: 8 }}>
        <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.5px", color: TEXT }}>
          nudge<span style={{ color: ACCENT }}>.</span>
        </span>
      </div>

      {/* Tagline */}
      <p style={{ fontSize: 14, color: MUTED, lineHeight: 1.5, marginBottom: 48, marginTop: 0 }}>
        Your friends send you opportunities.<br />You just have to act on one.
      </p>

      {/* Main textarea */}
      <div style={{ marginBottom: 32 }}>
        <label
          style={{
            display: "block",
            fontSize: 13,
            color: MUTED,
            marginBottom: 8,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
          }}
        >
          Opportunity
        </label>
        <div
          style={{
            background: SURFACE,
            border: "1px solid #2a2a2a",
            borderRadius: 8,
            padding: "16px 18px",
            minHeight: 180,
            fontSize: 15,
            color: "#444",
            lineHeight: 1.6,
            fontFamily: MONO,
            fontVariantLigatures: "none",
            position: "relative",
          }}
        >
          <span style={{ color: "#3a3a3a" }}>
            Paste a job link, tweet, or message your friend sent you...
          </span>
        </div>
      </div>

      {/* Optional fields row */}
      <div style={{ display: "flex", gap: 16, marginBottom: 40 }}>
        <div style={{ flex: 1 }}>
          <label
            style={{
              display: "block",
              fontSize: 12,
              color: "#4a4a4a",
              marginBottom: 6,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Who sent this? <span style={{ color: "#333" }}>(optional)</span>
          </label>
          <div
            style={{
              background: SURFACE,
              border: "1px solid #222",
              borderRadius: 6,
              padding: "10px 14px",
              fontSize: 14,
              color: "#333",
              fontFamily: MONO,
              fontVariantLigatures: "none",
            }}
          >
            &nbsp;
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <label
            style={{
              display: "block",
              fontSize: 12,
              color: "#4a4a4a",
              marginBottom: 6,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            What did they say? <span style={{ color: "#333" }}>(optional)</span>
          </label>
          <div
            style={{
              background: SURFACE,
              border: "1px solid #222",
              borderRadius: 6,
              padding: "10px 14px",
              fontSize: 14,
              color: "#333",
              fontFamily: MONO,
              fontVariantLigatures: "none",
            }}
          >
            &nbsp;
          </div>
        </div>
      </div>

      {/* CTA button — the ONLY accent element on this screen */}
      <button
        style={{
          background: ACCENT,
          color: "#0D0D0D",
          border: "none",
          borderRadius: 8,
          padding: "16px 24px",
          fontSize: 16,
          fontWeight: 700,
          fontFamily: MONO,
          fontVariantLigatures: "none",
          cursor: "pointer",
          width: "100%",
          textAlign: "left",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          letterSpacing: "-0.2px",
        }}
      >
        <span>Generate my kit</span>
        <span style={{ fontSize: 18 }}>→</span>
      </button>

      {/* Kit counter */}
      <p style={{ marginTop: 16, fontSize: 13, color: MUTED, textAlign: "center" }}>
        3 free nudges remaining
      </p>

      {/* Divider + board link */}
      <div style={{ marginTop: "auto", paddingTop: 48 }}>
        <div style={{ borderTop: "1px solid #1e1e1e", paddingTop: 20 }}>
          <span style={{ fontSize: 12, color: "#333", cursor: "pointer" }}>
            View board →
          </span>
        </div>
      </div>
    </div>
  );
}
