import { useGetSession, useCreateSubscription } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";

declare global {
  interface Window {
    DodoCheckout?: {
      open: (options: {
        productId: string;
        onSuccess: (data: { subscriptionId?: string; id?: string }) => void;
        onCancel?: () => void;
        onError?: (err: unknown) => void;
      }) => void;
    };
  }
}

export default function Paywall() {
  const [, navigate] = useLocation();
  const { data: session, isLoading } = useGetSession();
  const createSubscription = useCreateSubscription();
  const { toast } = useToast();
  const [productId, setProductId] = useState<string | null>(null);

  useEffect(() => {
    if (session?.isSubscribed) {
      navigate("/");
    }
  }, [session, navigate]);

  useEffect(() => {
    const baseUrl = import.meta.env.BASE_URL as string;
    fetch(`${baseUrl}api/config`)
      .then((r) => r.json())
      .then((data: { dodoProductId: string | null }) => {
        if (data.dodoProductId) setProductId(data.dodoProductId);
      })
      .catch(() => {});
  }, []);

  const handleSubscribe = () => {
    if (!window.DodoCheckout) {
      toast({ title: "Checkout failed to load", variant: "destructive" });
      return;
    }

    if (!productId) {
      toast({
        title: "Configuration error",
        description: "Subscription is not yet configured",
        variant: "destructive",
      });
      return;
    }

    window.DodoCheckout.open({
      productId,
      onSuccess: (data) => {
        createSubscription.mutate(
          { data: { subscriptionId: data.subscriptionId || data.id || "test_sub" } },
          {
            onSuccess: () => {
              toast({ title: "Subscription activated!" });
              navigate("/");
            },
            onError: () => {
              toast({ title: "Failed to verify subscription", variant: "destructive" });
            },
          }
        );
      },
      onError: (err) => {
        console.error("Dodo error", err);
        toast({ title: "Payment failed", variant: "destructive" });
      },
    });
  };

  if (isLoading) return <div className="p-24 text-center">Loading...</div>;

  const kitsUsed = session?.kitCount || 0;
  const kitsRemaining = Math.max(0, 3 - kitsUsed);

  return (
    <div className="container mx-auto max-w-lg px-4 py-24">
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-full mb-6">
          <LockKeyhole className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-4xl font-serif font-bold text-foreground mb-4">
          Unlock Unlimited Kits
        </h1>
        <p className="text-lg text-muted-foreground">
          You've used {kitsUsed} of your 3 free kits. Subscribe to keep generating custom outreach.
        </p>
      </div>

      <Card className="border-primary/20 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary to-orange-400" />
        <CardHeader className="text-center pt-8">
          <CardTitle className="text-2xl font-serif">Nudge Pro</CardTitle>
          <CardDescription className="text-base mt-2">
            <span className="text-3xl font-bold text-foreground">₹49</span> / month
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-4 px-8">
          <div className="flex items-center gap-3 text-muted-foreground">
            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
            <span>Unlimited job opportunity activations</span>
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
            <span>Personalized cold emails &amp; referral asks</span>
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
            <span>Actionable resume update checklists</span>
          </div>
          <div className="flex items-center gap-3 text-muted-foreground">
            <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />
            <span>Kanban board tracking &amp; reminders</span>
          </div>
        </CardContent>
        <CardFooter className="pb-8 px-8 pt-6">
          <Button
            onClick={handleSubscribe}
            className="w-full h-14 text-lg font-bold shadow-lg hover:shadow-xl transition-all"
          >
            Subscribe ₹49/month
          </Button>
        </CardFooter>
      </Card>

      <div className="text-center mt-8 text-sm text-muted-foreground">
        {kitsRemaining > 0 ? (
          <p>
            Or{" "}
            <a href="/" className="text-primary hover:underline">
              use your remaining {kitsRemaining} free kits
            </a>
          </p>
        ) : (
          <p>You have 0 free kits remaining.</p>
        )}
      </div>
    </div>
  );
}
