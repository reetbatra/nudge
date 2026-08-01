import { Sparkles } from "lucide-react";

export function WelcomeBackBanner({ days }: { days: number }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-primary/10 bg-primary/5 px-4 py-3 text-sm text-foreground/80 mb-4 sm:mb-6">
      <Sparkles className="w-4 h-4 text-primary/60 shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        Welcome back — it's been {days} day{days === 1 ? "" : "s"}. Nothing broke while you
        were away, and nothing here is upset with you. Just one card, one action, and you're
        caught up.
      </p>
    </div>
  );
}
