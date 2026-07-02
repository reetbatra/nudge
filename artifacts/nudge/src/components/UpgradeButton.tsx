import { useGetSession, useCreateCheckoutSession } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Crown } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export function UpgradeButton() {
  const { data: session } = useGetSession();
  const checkout = useCreateCheckoutSession({
    mutation: {
      onSuccess: (data) => {
        window.location.href = data.checkoutUrl;
      },
      onError: () => {
        toast({ title: "Couldn't start checkout", description: "Try again in a moment.", variant: "destructive" });
      },
    },
  });

  if (!session) return null;

  if (session.isSubscribed) {
    return (
      <div
        className="flex items-center gap-1.5 text-xs font-medium text-primary bg-primary/10 rounded-full px-2.5 py-1"
        title="Subscribed via Dodo Payments"
      >
        <Crown className="w-3.5 h-3.5" />
        Pro
      </div>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => checkout.mutate()}
      disabled={checkout.isPending}
    >
      <Crown className="w-3.5 h-3.5" />
      {checkout.isPending ? "Loading…" : "Upgrade"}
    </Button>
  );
}
