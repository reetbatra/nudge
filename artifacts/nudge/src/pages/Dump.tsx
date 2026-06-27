import { useState } from "react";
import { useLocation } from "wouter";
import { useGetSession } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Send, UserRound } from "lucide-react";

export default function Dump() {
  const [, navigate] = useLocation();
  const { setInputPayload } = useKitContext();
  const { data: session, isLoading } = useGetSession();

  const [rawInput, setRawInput] = useState("https://linkedin.com/jobs/view/senior-devrel-dodo-payments");
  const [sentBy, setSentBy] = useState("Harkirat");
  const [senderContext, setSenderContext] = useState("thought you'd be perfect");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim()) return;

    if (session && session.kitCount >= 3 && !session.isSubscribed) {
      navigate("/paywall");
      return;
    }

    setInputPayload({ rawInput, sentBy, senderContext });
    navigate("/loading");
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12 md:py-24">
      <div className="text-center mb-12">
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground mb-4 tracking-tight">
          Job opportunities, activated.
        </h1>
        <p className="text-lg text-muted-foreground max-w-xl mx-auto">
          Paste a job link or a message from a friend. Get a ready-to-send cold email, referral ask, and resume to-do list in 30 seconds.
        </p>
      </div>

      <Card className="shadow-lg border-primary/10">
        <CardHeader className="bg-primary/5 pb-6 border-b border-primary/10">
          <CardTitle className="font-serif text-2xl flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            New Dump
          </CardTitle>
          <CardDescription>
            Forwarded from WhatsApp, Twitter, or LinkedIn? Paste it below.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="rawInput" className="text-sm font-semibold">The Job / Message</Label>
              <Textarea
                id="rawInput"
                placeholder="Paste URL or raw message text here..."
                className="min-h-[150px] font-mono text-sm bg-white"
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="sentBy" className="text-sm font-semibold flex items-center gap-2">
                  <UserRound className="w-4 h-4 text-muted-foreground" />
                  Sent by (Optional)
                </Label>
                <Input
                  id="sentBy"
                  placeholder="e.g. Harkirat"
                  className="bg-white"
                  value={sentBy}
                  onChange={(e) => setSentBy(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="senderContext" className="text-sm font-semibold flex items-center gap-2">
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
              disabled={isLoading || !rawInput.trim()}
            >
              Generate Kit
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
