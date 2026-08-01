import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock, Eye, EyeOff } from "lucide-react";

type Status = "checking" | "locked" | "unlocked" | "error";

const baseUrl = import.meta.env.BASE_URL;

export function AccessGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("checking");
  const [key, setKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    fetch(`${baseUrl}api/session`)
      .then((res) => setStatus(res.status === 401 ? "locked" : res.ok ? "unlocked" : "error"))
      .catch(() => setStatus("error"));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${baseUrl}api/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (res.ok) {
        setStatus("unlocked");
      } else {
        setError("Incorrect key");
      }
    } catch {
      setError("Couldn't reach the server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "checking") return null;

  if (status === "unlocked") return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <Card className="w-full max-w-sm shadow-lg border-primary/10">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <Lock className="w-5 h-5 text-primary" />
          </div>
          <CardTitle className="font-serif text-2xl italic">Nudge</CardTitle>
          <CardDescription>
            {status === "error"
              ? "Couldn't reach the server. Check your connection and try again."
              : "Enter the access key to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <Input
                type={showKey ? "text" : "password"}
                placeholder="Access key"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoFocus
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
                aria-label={showKey ? "Hide access key" : "Show access key"}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting || !key.trim()}>
              Unlock
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
