import { useState, useEffect } from "react";

const LORA = "'Lora', Georgia, serif";

const T = {
  bg: "#F7F5F1",
  surface: "#FFFFFF",
  surface2: "#F9F7F3",
  surface3: "#FDFCFA",
  border: "#E8E4DC",
  borderAlt: "#EAE6DF",
  borderInput: "#E3DFD8",
  textPrimary: "#191512",
  textBody: "#2C2420",
  textSecondary: "#8A8680",
  textMuted: "#B8B3AB",
  textFaint: "#C8C3BB",
  textGhost: "#D4CEC5",
  accent: "#D14B0A",
  accentBg: "#FEF2EA",
  accentBorder: "#F5D5BE",
};

const css = `
@keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }
@keyframes fadeUp {
  from { opacity:0; transform:translateY(8px); }
  to   { opacity:1; transform:translateY(0); }
}
`;

const FULL_OUTREACH = `Hi Raahul,

I came across the Senior DevRel opening at Dodo Payments — it's exactly where I've been building toward. I've shipped developer documentation and API tutorials for fintech platforms, run live workshops at PyCon India (450 attendees), and built a community of ~3k developers around payment infrastructure tooling.

Dodo's approach to developer experience genuinely stands out. Happy to share specifics.

Worth a 20-minute call?

— Reet`;

const REFERRAL = `Hey Harkirat — appreciate the nudge on the Dodo DevRel role. Would you be open to putting in a quick word with the hiring team? Even a one-liner would help a lot.

No pressure at all if timing's off — just thought I'd ask since you were kind enough to share it.`;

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
        border: "1px solid #DDD9D2", color: T.textSecondary, borderRadius: 8,
        padding: "7px 18px", fontFamily: LORA, fontSize: 13, fontWeight: 500,
        background: "transparent", cursor: "pointer",
      }}>Board</button>
    </nav>
  );
}

function SectionHeader({ label, onCopy }: { label: string; onCopy?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
      <span style={{
        fontSize: 11, fontWeight: 600, color: T.textMuted,
        textTransform: "uppercase", letterSpacing: "0.1em",
      }}>{label}</span>
      <button
        onClick={() => { setCopied(true); setTimeout(() => setCopied(false), 2000); onCopy?.(); }}
        style={{
          border: "1px solid #E3DFD8", color: T.textSecondary, borderRadius: 6,
          padding: "4px 14px", fontFamily: LORA, fontSize: 12,
          background: "transparent", cursor: "pointer",
        }}
      >
        {copied ? "Copied ✓" : "Copy"}
      </button>
    </div>
  );
}

export function Kit() {
  const [displayedText, setDisplayedText] = useState("");
  const [streamDone, setStreamDone] = useState(false);
  const [showReferral, setShowReferral] = useState(false);
  const [showTodo, setShowTodo] = useState(false);
  const [showActions, setShowActions] = useState(false);

  useEffect(() => {
    let i = 0;
    const id = setInterval(() => {
      i += 3;
      setDisplayedText(FULL_OUTREACH.slice(0, i));
      if (i >= FULL_OUTREACH.length) {
        clearInterval(id);
        setStreamDone(true);
        setTimeout(() => setShowReferral(true), 350);
        setTimeout(() => setShowTodo(true), 850);
        setTimeout(() => setShowActions(true), 1350);
      }
    }, 12);
    return () => clearInterval(id);
  }, []);

  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: LORA }}>
      <style>{css}</style>
      <Nav />
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "104px 28px 96px" }}>

        {/* ── Kit header ──────────────────────────────────────── */}
        <h2 style={{
          fontSize: 27, fontWeight: 700, color: T.textPrimary,
          letterSpacing: "-0.8px", lineHeight: 1.2, marginBottom: 12, marginTop: 0,
        }}>
          Senior DevRel at Dodo Payments
        </h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 36 }}>
          <span style={{
            background: T.accentBg, color: T.accent, border: `1px solid ${T.accentBorder}`,
            borderRadius: 5, padding: "3px 9px", fontSize: 11, fontWeight: 600,
            textTransform: "uppercase", letterSpacing: "0.06em",
          }}>apply</span>
          <span style={{ color: "#DDD9D2" }}>·</span>
          <span style={{ fontSize: 13, color: T.textSecondary }}>via Harkirat</span>
          <span style={{ color: "#DDD9D2" }}>·</span>
          <span style={{ fontSize: 13, color: T.textMuted }}>Follow up Sat, Jul 4</span>
        </div>

        {/* ── Cold Outreach ───────────────────────────────────── */}
        <div style={{ marginBottom: 32 }}>
          <SectionHeader label="✉  Cold Outreach" />
          <div style={{
            background: T.surface2, border: `1px solid ${T.border}`,
            borderRadius: 12, padding: "22px 24px", minHeight: 150,
          }}>
            <p style={{
              fontSize: 13, color: T.textBody, lineHeight: 1.85,
              whiteSpace: "pre-wrap", margin: 0,
            }}>
              {displayedText}
              {!streamDone && (
                <span style={{
                  display: "inline-block", color: T.accent,
                  animation: "blink 0.9s step-end infinite",
                }}>▍</span>
              )}
            </p>
          </div>
        </div>

        {/* ── Referral Ask ─────────────────────────────────────── */}
        {showReferral && (
          <div style={{
            marginBottom: 32,
            animation: "fadeUp 0.4s ease forwards",
          }}>
            <SectionHeader label="👥  Referral Ask · via Harkirat" />
            <div style={{
              background: T.surface2, border: `1px solid ${T.border}`,
              borderRadius: 12, padding: "22px 24px",
            }}>
              <p style={{
                fontSize: 13, color: T.textBody, lineHeight: 1.85,
                whiteSpace: "pre-wrap", margin: 0,
              }}>
                {REFERRAL}
              </p>
            </div>
          </div>
        )}

        {/* ── Resume todo + follow-up ──────────────────────────── */}
        {showTodo && (
          <div style={{
            background: T.surface3, border: "1px solid #EAE6DF",
            borderRadius: 12, padding: "18px 22px", marginBottom: 28,
            animation: "fadeUp 0.5s ease forwards",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{
                width: 16, height: 16, flexShrink: 0,
                border: "1.5px solid #D4CEC5", borderRadius: 4,
              }} />
              <span style={{ fontSize: 14, color: T.textSecondary }}>
                Make resume for Senior DevRel at Dodo Payments
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 14 }}>🔔</span>
              <span style={{ fontSize: 13, color: T.textMuted }}>
                Follow up · Sat, Jul 4
              </span>
            </div>
          </div>
        )}

        {/* ── Action buttons ───────────────────────────────────── */}
        {showActions && (
          <div style={{
            display: "flex", gap: 12,
            animation: "fadeUp 0.6s ease forwards",
          }}>
            <button style={{
              flex: 1, background: T.accent, color: "#FFF",
              border: "none", borderRadius: 10, padding: "16px 20px",
              fontFamily: LORA, fontSize: 16, fontWeight: 700, cursor: "pointer",
            }}>
              Mark as Applied
            </button>
            <button style={{
              flex: 1, background: T.surface, color: T.textSecondary,
              border: "1px solid #E3DFD8", borderRadius: 10, padding: "16px 20px",
              fontFamily: LORA, fontSize: 15, cursor: "pointer",
            }}>
              Save for later
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
