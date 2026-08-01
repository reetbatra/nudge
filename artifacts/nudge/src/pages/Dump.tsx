import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useKitContext } from "@/context/KitContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Send, UserRound, Image, X, Compass } from "lucide-react";
import { JobTrackSelector, type JobTrack } from "@/components/JobTrack";

export default function Dump() {
  const [, navigate] = useLocation();
  const { setInputPayload } = useKitContext();

  const [rawInput, setRawInput] = useState("");
  const [sentBy, setSentBy] = useState("");
  const [senderContext, setSenderContext] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [jobTrack, setJobTrack] = useState<JobTrack | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        setRawInput("");
        setImageBase64(undefined);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setImageBase64(base64);
        setRawInput("");
      };
      reader.readAsDataURL(file);
    },
    []
  );

  const clearImage = () => {
    setImageBase64(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasContent = rawInput.trim() || imageBase64;
    if (!hasContent) return;
    setInputPayload({ rawInput, sentBy, senderContext, imageBase64, jobTrackOverride: jobTrack });
    navigate("/loading");
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12 md:py-24">
      <div className="text-center mb-8 sm:mb-12">
        <div className="mb-2">
          <span className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tighter text-primary">
            Nudge
          </span>
          <span className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tighter text-foreground">
            .
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-serif font-medium text-foreground mb-3 sm:mb-4">
          Add a job to the pipeline.
        </h1>
        <p className="text-sm sm:text-lg text-muted-foreground max-w-xl mx-auto">
          Paste a job link or description. We'll pull the company and role, then
          track it through referral → resume → apply.
        </p>
      </div>

      <Card className="shadow-lg border-primary/10">
        <CardHeader className="bg-primary/5 pb-6 border-b border-primary/10">
          <CardTitle className="font-serif text-2xl flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            New Job
          </CardTitle>
          <CardDescription>
            Paste the job posting link or description below, or upload a screenshot.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="rawInput" className="text-sm font-semibold">
                The Job Link / Description
              </Label>
              {!imageBase64 ? (
                <Textarea
                  id="rawInput"
                  placeholder="Paste a URL or raw message text here..."
                  className="min-h-[150px] font-mono text-sm bg-white"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  required={!imageBase64}
                />
              ) : (
                <div className="relative rounded-lg overflow-hidden border border-border bg-white">
                  <img
                    src={imageBase64}
                    alt="Uploaded screenshot"
                    className="max-h-[300px] w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {!imageBase64 && (
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Image className="w-4 h-4" />
                    Or upload a screenshot
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    A job board listing, LinkedIn post, even a photo of your screen
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <Compass className="w-4 h-4 text-muted-foreground" />
                What kind of role? (Optional — we'll guess if you skip this)
              </Label>
              <JobTrackSelector value={jobTrack} onChange={setJobTrack} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label
                  htmlFor="sentBy"
                  className="text-sm font-semibold flex items-center gap-2"
                >
                  <UserRound className="w-4 h-4 text-muted-foreground" />
                  Forwarded by (Optional)
                </Label>
                <Input
                  id="sentBy"
                  placeholder="e.g. Harkirat, if a friend sent this"
                  className="bg-white"
                  value={sentBy}
                  onChange={(e) => setSentBy(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label
                  htmlFor="senderContext"
                  className="text-sm font-semibold flex items-center gap-2"
                >
                  <Send className="w-4 h-4 text-muted-foreground" />
                  What did they say? (Optional)
                </Label>
                <Input
                  id="senderContext"
                  placeholder="e.g. 'Thought you'd be perfect'"
                  className="bg-white"
                  value={senderContext}
                  onChange={(e) => setSenderContext(e.target.value)}
                />
              </div>
            </div>


            <Button
              type="submit"
              className="w-full h-12 text-lg font-serif italic tracking-wide mt-4"
              disabled={!rawInput.trim() && !imageBase64}
            >
              Add to Pipeline
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
