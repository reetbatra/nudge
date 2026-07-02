import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { usePushSubscription } from "@/hooks/use-push-subscription";
import { toast } from "@/hooks/use-toast";

export function NotificationSetup() {
  const { status, error, subscribe, unsubscribe, sendTest } = usePushSubscription();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const handleEnable = async () => {
    setBusy(true);
    await subscribe();
    setBusy(false);
  };

  const handleTest = async () => {
    setBusy(true);
    const result = await sendTest();
    setBusy(false);
    if (result.ok) {
      toast({ title: "Test sent", description: "Check your notifications now." });
    } else {
      toast({ title: "Couldn't send test", description: result.error, variant: "destructive" });
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    await unsubscribe();
    setBusy(false);
  };

  const icon =
    status === "subscribed" ? (
      <BellRing className="w-5 h-5 text-primary" />
    ) : status === "denied" ? (
      <BellOff className="w-5 h-5 text-muted-foreground" />
    ) : (
      <Bell className="w-5 h-5" />
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" title="Daily nudge notifications">
          {icon}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Daily nudge notifications</DialogTitle>
          <DialogDescription>
            One push notification a day with today's job (or overdue follow-ups) — sent straight
            to your phone or laptop, no need to remember to open the app.
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          {status === "unsupported" && (
            <p className="text-sm text-muted-foreground">
              Your browser doesn't support push notifications. On iPhone, add this site to your
              Home Screen first (Share → Add to Home Screen), then try again from there.
            </p>
          )}
          {status === "denied" && (
            <p className="text-sm text-muted-foreground">
              Notifications are blocked for this site. Enable them in your browser's site settings,
              then reopen this dialog.
            </p>
          )}
          {status === "unsubscribed" && (
            <p className="text-sm text-muted-foreground">
              Not enabled yet. Turning this on is the single highest-leverage thing you can do to
              actually keep using this app.
            </p>
          )}
          {status === "subscribed" && (
            <p className="text-sm text-muted-foreground">
              Enabled. Send yourself a test to confirm it's working right now — don't wait until
              tomorrow to find out.
            </p>
          )}
          {error && <p className="text-sm text-destructive mt-2">{error}</p>}
        </div>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          {status !== "subscribed" ? (
            <Button onClick={handleEnable} disabled={busy || status === "unsupported"} className="gap-2 w-full">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Enable notifications
            </Button>
          ) : (
            <>
              <Button onClick={handleTest} disabled={busy} className="gap-2 w-full">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Send test nudge now
              </Button>
              <Button onClick={handleDisable} disabled={busy} variant="outline" className="w-full">
                Turn off
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
