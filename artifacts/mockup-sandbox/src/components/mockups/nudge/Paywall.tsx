const LORA = "'Lora', Georgia, serif";

const T = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  border: "#E8E4DC",
  textPrimary: "#191512",
  textSecondary: "#8A8680",
  textFaint: "#C8C3BB",
  accent: "#D14B0A",
  accentBg: "#FEF2EA",
};

function Nav() {
  return (
    <nav style={{
      position: "fixed", top: 0, left: 0, right: 0, height: 60,
      background: "rgba(247,245,241,0.95)", backdropFilter: "blur(12px)",
      borderBottom: "1px solid #EAE6DF", zIndex: 100,
      display: "flex", alignItems: "center", padding: "0 36px",
      fontFamily: LORA,
    }}>
      <span style={{ fontSize: 20, fontWeight: 700, color: T.textPrimary }}>
        nudge<span style={{ color: T.accent }}>.</span>
      </span>
    </nav>
  );
}

export function Paywall() {
  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: LORA }}>
      <Nav />
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        padding: "64px 24px", boxSizing: "border-box",
      }}>
        <div style={{ maxWidth: 460, width: "100%", textAlign: "center" }}>
          {/* Icon block */}
          <div style={{
            width: 56, height: 56, background: T.accentBg, borderRadius: 14,
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 28px", fontSize: 24,
          }}>
            ⚡
          </div>

          {/* Heading */}
          <h2 style={{
            fontSize: 28, fontWeight: 700, color: T.textPrimary,
            letterSpacing: "-0.8px", marginBottom: 12, marginTop: 0,
          }}>
            You've used your 3 free nudges.
          </h2>

          {/* Body */}
          <p style={{
            fontSize: 16, fontWeight: 300, color: T.textSecondary,
            lineHeight: 1.65, marginBottom: 36, marginTop: 0,
          }}>
            Unlock unlimited kits, board tracking, and follow-up reminders — for the cost of one coffee a month.
          </p>

          {/* Pricing card */}
          <div style={{
            background: T.surface, border: `1px solid ${T.border}`,
            borderRadius: 18, padding: 28,
            boxShadow: "0 4px 24px rgba(25,21,18,0.07)",
            marginBottom: 16,
          }}>
            {/* Price */}
            <div style={{
              display: "flex", alignItems: "baseline", justifyContent: "center",
              gap: 4, marginBottom: 6,
            }}>
              <span style={{
                fontSize: 40, fontWeight: 700, color: T.textPrimary,
                letterSpacing: "-1.5px",
              }}>₹49</span>
              <span style={{ fontSize: 15, color: T.textSecondary }}>/month</span>
            </div>

            {/* Subtitle */}
            <p style={{
              fontSize: 13, color: "#C0BBAF", marginBottom: 24, marginTop: 0,
            }}>
              Unlimited nudges · Cancel anytime
            </p>

            {/* Subscribe button */}
            <button style={{
              width: "100%", background: T.accent, color: "#FFF",
              border: "none", borderRadius: 10, padding: "17px 24px",
              fontFamily: LORA, fontSize: 16, fontWeight: 700, cursor: "pointer",
              display: "flex", justifyContent: "space-between", alignItems: "center",
              boxSizing: "border-box",
            }}>
              <span>Subscribe with Dodo</span>
              <span>→</span>
            </button>
          </div>

          {/* Back link */}
          <button style={{
            background: "transparent", border: "none", cursor: "pointer",
            fontSize: 13, color: "#C0BBAF", fontFamily: LORA,
          }}>
            ← Back
          </button>
        </div>
      </div>
    </div>
  );
}
