import { useEffect, useState } from "react";

const LORA = "'Lora', Georgia, serif";

const T = {
  bg: "#F7F5F1",
  accent: "#D14B0A",
  textMuted: "#B8B3AB",
  textPrimary: "#191512",
  border: "#E3DFD8",
};

const steps = [
  { label: "Reading link...", completeAt: 720 },
  { label: "Extracting opportunity...", completeAt: 1480 },
  { label: "Generating your kit...", completeAt: Infinity },
];

const css = `
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
`;

function Spinner() {
  return (
    <div style={{
      width: 20, height: 20, flexShrink: 0,
      border: `2px solid ${T.border}`,
      borderTopColor: T.accent,
      borderRadius: "50%",
      animation: "spin 0.8s linear infinite",
    }} />
  );
}

function Check() {
  return (
    <span style={{
      width: 20, textAlign: "center", flexShrink: 0,
      fontSize: 14, color: T.accent, fontFamily: LORA,
    }}>✓</span>
  );
}

export function Loading() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      setElapsed(Date.now() - start);
    }, 50);
    return () => clearInterval(id);
  }, []);

  const visibleCount = elapsed < 720 ? 1 : elapsed < 1480 ? 2 : 3;

  return (
    <div style={{ background: T.bg, minHeight: "100vh", fontFamily: LORA }}>
      <style>{css}</style>
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <div style={{ minWidth: 290 }}>
          <p style={{
            fontSize: 12, fontWeight: 700, color: T.textMuted,
            textTransform: "uppercase", letterSpacing: "0.1em",
            marginBottom: 6, marginTop: 0,
          }}>
            Building your kit...
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {steps.slice(0, visibleCount).map((step, i) => {
              const done = elapsed >= step.completeAt;
              const isLast = i === 2;
              return (
                <div
                  key={i}
                  style={{
                    display: "flex", alignItems: "center", gap: 14,
                    animation: i > 0 ? "fadeUp 0.3s ease" : "none",
                  }}
                >
                  {done ? <Check /> : <Spinner />}
                  <span style={{
                    fontSize: 16, color: isLast ? T.accent : T.textPrimary,
                    fontWeight: isLast ? 600 : 400,
                  }}>
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
