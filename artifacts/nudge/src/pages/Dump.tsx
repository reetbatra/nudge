import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useGetSession } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Send, UserRound, Zap, Lock, Gift, Image, X } from "lucide-react";

const FREE_KIT_LIMIT = 3;

function formatTrialEnd(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const hours = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60));
  if (hours <= 0) return "";
  if (hours < 24) return `${hours}h left`;
  const days = Math.ceil(hours / 24);
  return `${days}d left`;
}

export default function Dump() {
  const [, navigate] = useLocation();
  const { setInputPayload } = useKitContext();
  const { data: session, isLoading } = useGetSession();

  const [rawInput, setRawInput] = useState("");
  const [sentBy, setSentBy] = useState("");
  const [senderContext, setSenderContext] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const kitCount = session?.kitCount ?? 0;
  const isSubscribed = session?.isSubscribed ?? false;
  const trialEndAt = session?.trialEndAt;
  const isInTrial = !!trialEndAt && new Date(trialEndAt) > new Date();
  const kitsLeft = Math.max(0, FREE_KIT_LIMIT - kitCount);
  const atLimit = kitCount >= FREE_KIT_LIMIT && !isSubscribed && !isInTrial;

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
    if (!hasContent || atLimit) return;
    setInputPayload({ rawInput, sentBy, senderContext, imageBase64 });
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
          Job opportunities, activated.
        </h1>
        <p className="text-sm sm:text-lg text-muted-foreground max-w-xl mx-auto">
          Paste a job link or a message from a friend. Get a ready-to-send cold
          email, referral ask, and resume to-do list in 30 seconds.
        </p>
      </div>

      {!isLoading && kitCount === 0 && (
        <div className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
          {[
            { step: "1", icon: "📋", label: "Dump it", desc: "Paste a job link, message, or screenshot" },
            { step: "2", icon: "⚡", label: "Get your kit", desc: "Cold email, referral ask, resume checklist" },
            { step: "3", icon: "🎯", label: "Act on it", desc: "Track & follow up from the Board" },
          ].map(({ step, icon, label, desc }) => (
            <div key={step} className="flex flex-col items-center text-center p-3 sm:p-4 rounded-xl border border-primary/10 bg-primary/3">
              <span className="text-2xl mb-1">{icon}</span>
              <span className="text-xs font-bold text-primary uppercase tracking-wide">{label}</span>
              <span className="text-[11px] text-muted-foreground mt-1 leading-snug hidden sm:block">{desc}</span>
            </div>
          ))}
        </div>
      )}

      {isInTrial && !isSubscribed && (
        <div className="mb-6 rounded-lg px-4 sm:px-5 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 border bg-green-50 border-green-200 text-green-800">
          <div className="flex items-center gap-3">
            <Gift className="w-5 h-5 shrink-0 text-green-600" />
            <span className="text-sm font-medium">
              Free trial active. {formatTrialEnd(trialEndAt)}
            </span>
          </div>
          <span className="text-sm font-semibold">Unlimited kits</span>
        </div>
      )}

      {!isSubscribed && !isLoading && !isInTrial && kitCount > 0 && (
        <div
          className={`mb-6 rounded-lg px-4 sm:px-5 py-3 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 border ${
            atLimit
              ? "bg-destructive/10 border-destructive/30 text-destructive"
              : "bg-primary/8 border-primary/20 text-foreground"
          }`}
        >
          <div className="flex items-center gap-3">
            {atLimit ? (
              <Lock className="w-5 h-5 shrink-0" />
            ) : (
              <Zap className="w-5 h-5 shrink-0 text-primary" />
            )}
            <span className="text-sm font-medium">
              {atLimit
                ? "You've used all 3 free kits."
                : `${kitsLeft} free kit${kitsLeft === 1 ? "" : "s"} remaining`}
            </span>
          </div>
          <Button
            size="sm"
            variant={atLimit ? "destructive" : "outline"}
            onClick={() => navigate("/paywall")}
            className="w-full sm:w-auto"
          >
            {atLimit ? "Subscribe to continue" : "Go unlimited at ₹49/mo"}
          </Button>
        </div>
      )}

      <Card className="shadow-lg border-primary/10">
        <CardHeader className="bg-primary/5 pb-6 border-b border-primary/10">
          <CardTitle className="font-serif text-2xl flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            New Dump
          </CardTitle>
          <CardDescription>
            Forwarded from WhatsApp, Twitter, or LinkedIn? Paste it below, or upload a screenshot.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="rawInput" className="text-sm font-semibold">
                The Job / Message
              </Label>
              {!imageBase64 ? (
                <Textarea
                  id="rawInput"
                  placeholder="Paste a URL or raw message text here..."
                  className="min-h-[150px] font-mono text-sm bg-white"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  required={!imageBase64}
                  disabled={atLimit}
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
                    disabled={atLimit}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={atLimit}
                  >
                    <Image className="w-4 h-4" />
                    Or upload a screenshot
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    WhatsApp, LinkedIn, Twitter, even a photo of your screen
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label
                  htmlFor="sentBy"
                  className="text-sm font-semibold flex items-center gap-2"
                >
                  <UserRound className="w-4 h-4 text-muted-foreground" />
                  Sent by (Optional)
                </Label>
                <Input
                  id="sentBy"
                  placeholder="e.g. Harkirat"
                  className="bg-white"
                  value={sentBy}
                  onChange={(e) => setSentBy(e.target.value)}
                  disabled={atLimit}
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
                  disabled={atLimit}
                />
              </div>
            </div>


            <Button
              type="submit"
              className="w-full h-12 text-lg font-serif italic tracking-wide mt-4"
              disabled={isLoading || (!rawInput.trim() && !imageBase64) || atLimit}
            >
              {atLimit ? "Subscribe to Generate Kit" : "Generate Kit"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
