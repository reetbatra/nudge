import { useEffect, useRef } from "react";
import { useGetSession } from "@workspace/api-client-react";
import { Sparkles } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const MILESTONES = [10, 25, 50, 100, 200, 500, 1000];
const SEEN_MILESTONE_KEY = "nudge_seen_milestone";

const MILESTONE_MESSAGES: Record<number, string> = {
  10: "10 points — you're building a system, not just hoping for luck.",
  25: "25 points. That's real, repeated action — not a burst of motivation that'll fade.",
  50: "50 points. However this search ends, you showed up for it.",
  100: "100 points. This is what consistency actually looks like from the inside — unglamorous and it counts.",
  200: "200 points. You've done this enough times that it's a habit now, not a fight.",
  500: "500 points. Whatever anxiety this started under, look at what you built anyway.",
  1000: "1000 points. Extraordinary persistence, no other word for it.",
};

function highestMilestoneCrossed(points: number): number | null {
  const crossed = MILESTONES.filter((m) => points >= m);
  return crossed.length > 0 ? crossed[crossed.length - 1] : null;
}

export function PointsBadge() {
  const { data: session } = useGetSession();
  const points = session?.momentumPoints ?? 0;
  const hasChecked = useRef(false);

  useEffect(() => {
    if (session === undefined) return;

    const milestone = highestMilestoneCrossed(points);
    if (milestone === null) {
      hasChecked.current = true;
      return;
    }

    const lastSeen = Number(localStorage.getItem(SEEN_MILESTONE_KEY) ?? "0");
    if (hasChecked.current && milestone > lastSeen) {
      toast({ title: `🎉 ${milestone} momentum points`, description: MILESTONE_MESSAGES[milestone] });
    }
    if (milestone > lastSeen) {
      localStorage.setItem(SEEN_MILESTONE_KEY, String(milestone));
    }
    hasChecked.current = true;
  }, [points, session]);

  if (!session) return null;

  return (
    <div
      className="flex items-center gap-1.5 text-xs font-medium text-primary bg-primary/10 rounded-full px-2.5 py-1"
      title="Momentum points — earned per dump, outreach sent, and application. Never resets."
    >
      <Sparkles className="w-3.5 h-3.5" />
      {points}
    </div>
  );
}
