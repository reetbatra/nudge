import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type JobTrack = "devrel" | "fde" | "product" | "other";

export const TRACK_LABELS: Record<JobTrack, string> = {
  devrel: "DevRel",
  fde: "FDE",
  product: "Product",
  other: "Other",
};

export const TRACK_BADGE_CLASSES: Record<JobTrack, string> = {
  devrel: "bg-purple-100 text-purple-700 border-purple-200",
  fde: "bg-blue-100 text-blue-700 border-blue-200",
  product: "bg-green-100 text-green-700 border-green-200",
  other: "bg-muted text-muted-foreground border-border",
};

const TRACK_OPTIONS: JobTrack[] = ["devrel", "fde", "product", "other"];

export function JobTrackBadge({ track }: { track?: string | null }) {
  const normalized: JobTrack = (TRACK_OPTIONS as string[]).includes(track ?? "")
    ? (track as JobTrack)
    : "other";

  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${TRACK_BADGE_CLASSES[normalized]}`}
    >
      {TRACK_LABELS[normalized]}
    </Badge>
  );
}

export function JobTrackSelector({
  value,
  onChange,
}: {
  value?: JobTrack;
  onChange: (track: JobTrack | undefined) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant={!value ? "default" : "outline"}
        onClick={() => onChange(undefined)}
        className="h-8"
      >
        Auto-detect
      </Button>
      {TRACK_OPTIONS.map((track) => (
        <Button
          key={track}
          type="button"
          size="sm"
          variant={value === track ? "default" : "outline"}
          onClick={() => onChange(track)}
          className="h-8"
        >
          {TRACK_LABELS[track]}
        </Button>
      ))}
    </div>
  );
}
