import { useGetSession } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { CheckCircle2, LockKeyhole, Zap, Gift, ArrowLeft, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey } from "@workspace/api-client-react";
import { DodoPayments } from "dodopayments-checkout";

export default function Paywall() {
  const [, navigate] = useLocation();
  const { data: session, isLoading } = useGetSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpening, setIsOpening] = useState(false);

  useEffect(() => {
    if (session?.isSubscribed) {
      navigate("/");
    }
  }, [session, navigate]);

  const handleSubscribe = async () => {
    setIsOpening(true);
    try {
      const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${baseUrl}/api/subscription/checkout`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create checkout session");
      const { checkoutUrl } = (await res.json()) as { checkoutUrl: string };

      DodoPayments.Initialize({
        mode: "live",
        onEvent: (event) => {
          if (event.event_type === "checkout.redirect" || event.event_type === "checkout.closed") {
            queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
            navigate("/");
            toast({
              title: "Payment received!",
              description: "Your subscription is activating — refresh in a moment if needed.",
            });
          }
          if (event.event_type === "checkout.error") {
            toast({ title: "Payment failed", description: "Please try again.", variant: "destructive" });
          }
        },
      });

      DodoPayments.Checkout.open({ checkoutUrl });
    } catch (err) {
      console.error("Checkout error:", err);
      toast({ title: "Checkout failed to open", description: "Please try again.", variant: "destructive" });
    } finally {
      setIsOpening(false);
    }
  };

  if (isLoading) return <div className="p-24 text-center">Loading...</div>;

  const kitsUsed = session?.kitCount || 0;
  const trialEndAt = session?.trialEndAt;
  const isInTrial = !!trialEndAt && new Date(trialEndAt) > new Date();
  const kitsRemaining = Math.max(0, 3 - kitsUsed);

  return (
    <div className="container mx-auto max-w-xl px-4 py-12 sm:py-16 md:py-24">
      <div className="text-center mb-8 sm:mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-full mb-4 sm:mb-6">
          <LockKeyhole className="w-7 h-7 sm:w-8 sm:h-8 text-primary" />
        </div>
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-foreground mb-3 sm:mb-4">
          Unlock Unlimited Kits
        </h1>
        <p className="text-base md:text-lg text-muted-foreground max-w-md mx-auto">
          {isInTrial
            ? "Your free trial is active. Subscribe to keep generating after it ends."
            : kitsRemaining > 0
            ? `You've used ${kitsUsed} of your 3 free kits. Subscribe to keep generating custom outreach.`
            : "You've used all your free kits. Subscribe to keep generating custom outreach."}
        </p>
      </div>

      {isInTrial && (
        <div className="mb-6 rounded-lg px-5 py-3 flex items-center gap-3 border bg-green-50 border-green-200 text-green-800">
          <Gift className="w-5 h-5 shrink-0 text-green-600" />
          <span className="text-sm font-medium">Free trial active. Unlimited kits right now.</span>
        </div>
      )}

      <Card className="border-primary/20 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary to-orange-400" />
        <CardHeader className="text-center pt-8 pb-2">
          <CardTitle className="text-2xl font-serif">Nudge Pro</CardTitle>
          <div className="mt-2">
            <span className="text-4xl font-bold text-foreground">₹49</span>
            <span className="text-muted-foreground ml-1">/ month</span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Less than a cup of coffee. Way more useful.
          </p>
        </CardHeader>
        <CardContent className="space-y-3 pt-6 px-8">
          {[
            "Unlimited job opportunity activations",
            "Personalized cold emails & referral asks",
            "Actionable resume update checklists",
            "Kanban board tracking & reminders",
          ].map((feature) => (
            <div key={feature} className="flex items-center gap-3 text-muted-foreground">
              <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
              <span>{feature}</span>
            </div>
          ))}
        </CardContent>
        <CardFooter className="pb-8 px-8 pt-6 flex flex-col gap-3">
          <Button
            onClick={handleSubscribe}
            disabled={isOpening}
            className="w-full h-14 text-lg font-bold shadow-lg hover:shadow-xl transition-all gap-2"
          >
            {isOpening ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Opening checkout…
              </>
            ) : (
              <>
                <Zap className="w-5 h-5" />
                Subscribe ₹49/month
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="w-full text-muted-foreground hover:text-primary gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            {kitsRemaining > 0
              ? `Use ${kitsRemaining} free kit${kitsRemaining === 1 ? "" : "s"} first`
              : "Back to Nudge"}
          </Button>
        </CardFooter>
      </Card>

      <p className="text-center mt-8 text-xs text-muted-foreground">
        Cancel anytime. No questions asked.
      </p>
    </div>
  );
}
