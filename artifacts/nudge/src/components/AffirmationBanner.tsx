import { Heart } from "lucide-react";
import { getTodaysAffirmation } from "@/lib/affirmations";

export function AffirmationBanner() {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-primary/10 bg-primary/5 px-4 py-3 text-sm text-foreground/80 mb-4 sm:mb-6">
      <Heart className="w-4 h-4 text-primary/60 shrink-0 mt-0.5" />
      <p className="leading-relaxed">{getTodaysAffirmation()}</p>
    </div>
  );
}
