import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey, getListJobsQueryKey } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2 } from "lucide-react";

type Stage = "fetching" | "parsing" | "writing" | "done";

const STAGE_LABELS: Record<Stage, string> = {
  fetching: "Fetching job details...",
  parsing: "Understanding the opportunity...",
  writing: "Writing your outreach kit...",
  done: "Kit ready!",
};

function isUrl(str: string): boolean {
  try {
    const url = new URL(str.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export default function Loading() {
  const [, navigate] = useLocation();
  const { inputPayload, setInputPayload } = useKitContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [streamedText, setStreamedText] = useState("");
  const [stage, setStage] = useState<Stage>("fetching");

  useEffect(() => {
    if (!inputPayload) {
      navigate("/");
      return;
    }

    let isMounted = true;

    const run = async () => {
      try {
        const { rawInput, sentBy, senderContext } = inputPayload;
        const baseUrl = import.meta.env.BASE_URL;

        let content = rawInput;

        if (isUrl(rawInput)) {
          setStage("fetching");
          const fetchRes = await fetch(`${baseUrl}api/jobs/fetch-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: rawInput }),
          });
          if (fetchRes.ok) {
            const fetchData = await fetchRes.json() as { content: string };
            content = fetchData.content || rawInput;
          }
        } else {
          setStage("fetching");
          await new Promise((r) => setTimeout(r, 300));
        }

        if (!isMounted) return;
        setStage("parsing");

        const parseRes = await fetch(`${baseUrl}api/jobs/parse`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, sentBy, senderContext }),
        });

        let parsedJob: {
          company: string;
          role: string;
          actionType: string;
          contactPerson: string | null;
          sourcePlatform: string;
        } | undefined;

        if (parseRes.ok) {
          parsedJob = await parseRes.json();
        }

        if (!isMounted) return;
        setStage("writing");

        const generateRes = await fetch(`${baseUrl}api/jobs/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawInput, sentBy, senderContext, parsed: parsedJob }),
        });

        if (!generateRes.ok) {
          const errData = await generateRes.json().catch(() => ({ error: "Generation failed" })) as { error?: string };
          if (generateRes.status === 402) {
            toast({ title: "Kit limit reached", description: "Subscribe to keep generating kits." });
            navigate("/paywall");
            return;
          }
          throw new Error(errData?.error ?? "Generation failed");
        }

        const reader = generateRes.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (isMounted) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6);
            if (data === "[DONE]") {
              setStage("done");
              queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
              queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
            } else if (data.startsWith("{")) {
              try {
                const parsed = JSON.parse(data) as { chunk?: string; job?: { id: string }; error?: string };
                if (parsed.chunk) {
                  setStreamedText((prev) => prev + parsed.chunk);
                }
                if (parsed.job) {
                  setInputPayload(null);
                  if (isMounted) navigate(`/kit/${parsed.job.id}`);
                }
                if (parsed.error) {
                  throw new Error(parsed.error);
                }
              } catch {
                // ignore individual chunk parse failures
              }
            }
          }
        }
      } catch (err) {
        if (isMounted) {
          toast({ title: "Could not generate kit", description: String(err), variant: "destructive" });
          navigate("/");
        }
      }
    };

    run();

    return () => {
      isMounted = false;
    };
  }, [inputPayload, navigate, setInputPayload, toast, queryClient]);

  return (
    <div className="container mx-auto max-w-3xl px-4 py-24 flex flex-col items-center">
      {stage === "done" ? (
        <CheckCircle2 className="w-12 h-12 text-primary mb-8" />
      ) : (
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-8" />
      )}

      <h2 className="text-3xl font-serif font-bold text-foreground mb-3">
        {stage === "done" ? "Done — navigating to your kit" : "Brewing your outreach..."}
      </h2>

      <div className="flex items-center gap-2 mb-10">
        {(["fetching", "parsing", "writing"] as Stage[]).map((s) => (
          <span
            key={s}
            className={`text-sm px-3 py-1 rounded-full transition-colors font-medium ${
              stage === s
                ? "bg-primary text-primary-foreground"
                : stage === "done" ||
                  (s === "fetching" && ["parsing", "writing"].includes(stage)) ||
                  (s === "parsing" && stage === "writing")
                ? "bg-primary/15 text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {STAGE_LABELS[s]}
          </span>
        ))}
      </div>

      {streamedText && (
        <div className="w-full bg-white border border-border p-6 rounded-lg shadow-sm min-h-[260px] font-mono text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed relative overflow-hidden">
          {streamedText}
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
        </div>
      )}

      {!streamedText && (
        <div className="w-full bg-white border border-border p-6 rounded-lg shadow-sm min-h-[100px] flex items-center justify-center">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-primary/40 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
