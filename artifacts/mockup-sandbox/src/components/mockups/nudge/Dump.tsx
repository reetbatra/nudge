const LORA = "'Lora', Georgia, serif";

// ── Tokens ─────────────────────────────────────────────────────────────────
const T = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  border: "#E8E4DC",
  borderSubtle: "#F0EDE7",
  textPrimary: "#191512",
  textSecondary: "#8A8680",
  textMuted: "#B8B3AB",
  textFaint: "#C8C3BB",
  accent: "#D14B0A",
  shadow: "0 4px 28px rgba(25,21,18,0.08)",
};

function Nav() {
  return (
    <nav style={{
      position: "fixed", top: 0, left: 0, right: 0, height: 60,
      background: "rgba(247,245,241,0.95)", backdropFilter: "blur(12px)",
      borderBottom: `1px solid #EAE6DF`, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 36px", fontFamily: LORA,
    }}>
      <span style={{ fontSize: 20, fontWeight: 700, color: T.textPrimary }}>
        nudge<span style={{ color: T.accent }}>.</span>
      </span>
      <button style={{
        border: `1px solid #DDD9D2`, color: T.textSecondary, borderRadius: 8,
        padding: "7px 18px", fontFamily: LORA, fontSize: 13, fontWeight: 500,
        background: "transparent", cursor: "pointer",
      }}>
        Board
      </button>
    </nav>
  );
}

export function Dump() {
  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: LORA }}>
      <Nav />
      {/* Centred two-column layout */}
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        padding: "64px 40px", boxSizing: "border-box",
      }}>
        <div style={{
          display: "flex", flexWrap: "wrap", gap: 60, maxWidth: 1080, width: "100%",
          alignItems: "center",
        }}>
          {/* ── Left col: hero ─────────────────────────────────────── */}
          <div style={{ flex: "1 1 300px" }}>
            <p style={{
              fontSize: 11, fontWeight: 600, color: "#C0BBAF",
              letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 20, marginTop: 0,
            }}>
              For people with a good network
            </p>
            <h1 style={{
              fontSize: 50, fontWeight: 700, color: T.textPrimary,
              letterSpacing: "-2.5px", lineHeight: 1.08, marginBottom: 20, marginTop: 0,
            }}>
              Your friends send you jobs. You just have to act on one.
            </h1>
            <p style={{
              fontSize: 16, fontWeight: 300, color: T.textSecondary,
              lineHeight: 1.7, maxWidth: 360, marginBottom: 32, marginTop: 0,
            }}>
              Paste anything they sent — a link, tweet, or WhatsApp forward. Get a ready-to-send outreach kit in 30 seconds.
            </p>
            <p style={{ fontSize: 12, color: "#C8C3BB", margin: 0 }}>
              <span>LinkedIn</span>
              <span style={{ color: "#DDD9D2", margin: "0 6px" }}>·</span>
              <span>X / Twitter</span>
              <span style={{ color: "#DDD9D2", margin: "0 6px" }}>·</span>
              <span>WhatsApp</span>
              <span style={{ color: "#DDD9D2", margin: "0 6px" }}>·</span>
              <span>Any job link</span>
            </p>
          </div>

          {/* ── Right col: input card ───────────────────────────────── */}
          <div style={{
            flex: "0 1 420px",
            background: T.surface,
            border: `1px solid ${T.border}`,
            borderRadius: 18,
            padding: 26,
            boxShadow: T.shadow,
          }}>
            {/* Textarea */}
            <textarea
              readOnly
              value="https://linkedin.com/jobs/view/senior-devrel-dodo-payments"
              style={{
                width: "100%", boxSizing: "border-box",
                minHeight: 136, border: "none", outline: "none",
                color: T.textPrimary, fontFamily: LORA, fontSize: 15, lineHeight: 1.7,
                resize: "none", background: "transparent",
              }}
            />

            {/* Divider */}
            <div style={{ borderTop: `1px solid ${T.borderSubtle}`, margin: "16px -26px" }} />

            {/* Optional fields */}
            <div style={{ display: "flex", gap: 10, margin: "18px 0 22px" }}>
              <div style={{ flex: 1 }}>
                <label style={{
                  display: "block", fontSize: 10, fontWeight: 600, color: "#C8C3BB",
                  textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6,
                }}>
                  Who sent this?
                </label>
                <input
                  readOnly defaultValue="Harkirat"
                  style={{
                    width: "100%", boxSizing: "border-box",
                    background: T.bg, border: `1px solid #E3DFD8`,
                    borderRadius: 8, padding: "10px 12px",
                    fontFamily: LORA, fontSize: 14, color: T.textPrimary,
                    outline: "none",
                  }}
                />
              </div>
              <div style={{ flex: 1.6 }}>
                <label style={{
                  display: "block", fontSize: 10, fontWeight: 600, color: "#C8C3BB",
                  textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6,
                }}>
                  What did they say?
                </label>
                <input
                  readOnly defaultValue="thought you'd be perfect"
                  style={{
                    width: "100%", boxSizing: "border-box",
                    background: T.bg, border: `1px solid #E3DFD8`,
                    borderRadius: 8, padding: "10px 12px",
                    fontFamily: LORA, fontSize: 14, color: T.textPrimary,
                    outline: "none",
                  }}
                />
              </div>
            </div>

            {/* Generate button */}
            <button style={{
              width: "100%", background: T.accent, color: "#FFFFFF",
              border: "none", borderRadius: 10, padding: "17px 24px",
              fontFamily: LORA, fontSize: 16, fontWeight: 700,
              cursor: "pointer", display: "flex", justifyContent: "space-between",
              alignItems: "center",
            }}>
              <span>Generate my kit</span>
              <span>→</span>
            </button>

            {/* Counter */}
            <p style={{
              fontSize: 12, color: "#C8C3BB", textAlign: "center",
              marginTop: 14, marginBottom: 0,
            }}>
              3 free nudges remaining
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
