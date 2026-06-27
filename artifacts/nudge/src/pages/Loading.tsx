import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey, getListJobsQueryKey } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

type Stage = "fetching" | "parsing" | "writing" | "done" | "error";

const STAGE_LABELS: Record<"fetching" | "parsing" | "writing", string> = {
  fetching: "Fetching job details...",
  parsing: "Understanding the opportunity...",
  writing: "Writing your outreach kit...",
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
  const [errorMessage, setErrorMessage] = useState("");
  const [needsManualPaste, setNeedsManualPaste] = useState(false);
  const [manualContent, setManualContent] = useState("");

  const run = async (overrideContent?: string) => {
    if (!inputPayload) return;
    setStage("fetching");
    setErrorMessage("");
    setStreamedText("");
    setNeedsManualPaste(false);

    const { rawInput, sentBy, senderContext, imageBase64, userEmail } = inputPayload;
    const baseUrl = import.meta.env.BASE_URL;

    let content = overrideContent ?? rawInput;
    let isMounted = true;

    try {
      if (!overrideContent && imageBase64) {
        setStage("parsing");

        let parsedJob:
          | {
              company: string;
              role: string;
              actionType: string;
              contactPerson: string | null;
              sourcePlatform: string;
            }
          | undefined;

        const parseRes = await fetch(`${baseUrl}api/jobs/parse-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64, sentBy, senderContext }),
        });

        if (parseRes.ok) {
          parsedJob = await parseRes.json();
        } else {
          const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
          const errMsg = parseErr?.error ?? "Could not read the screenshot";
          setStage("error");
          setErrorMessage(errMsg + ". Try uploading a clearer image or pasting text instead.");
          return;
        }

        if (userEmail) {
          await fetch(`${baseUrl}api/session`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userEmail }),
          }).catch(() => {});
        }

        if (!isMounted) return;
        setStage("writing");

        const generateRes = await fetch(`${baseUrl}api/jobs/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawInput: "Screenshot upload", sentBy, senderContext, parsed: parsedJob }),
        });

        if (!generateRes.ok) {
          const errData = (await generateRes.json().catch(() => ({ error: "Generation failed" }))) as {
            error?: string;
          };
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
                const parsed = JSON.parse(data) as {
                  chunk?: string;
                  job?: { id: string };
                  error?: string;
                };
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
        return;
      }

      if (!overrideContent && isUrl(rawInput)) {
        const fetchRes = await fetch(`${baseUrl}api/jobs/fetch-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: rawInput }),
        });
        if (fetchRes.ok) {
          const fetchData = (await fetchRes.json()) as { content: string };
          content = fetchData.content || rawInput;
        } else {
          setNeedsManualPaste(true);
          return;
        }
      }

      if (!isMounted) return;
      setStage("parsing");

      let parsedJob:
        | {
            company: string;
            role: string;
            actionType: string;
            contactPerson: string | null;
            sourcePlatform: string;
          }
        | undefined;

      const parseRes = await fetch(`${baseUrl}api/jobs/parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, sentBy, senderContext }),
      });

      if (parseRes.ok) {
        parsedJob = await parseRes.json();
      } else {
        const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
        const errMsg = parseErr?.error ?? "Could not parse job info";
        setStage("error");
        setErrorMessage(errMsg + ". Please check the content and try again.");
        return;
      }

      if (userEmail) {
        await fetch(`${baseUrl}api/session`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userEmail }),
        }).catch(() => {});
      }

      if (!isMounted) return;
      setStage("writing");

      const generateRes = await fetch(`${baseUrl}api/jobs/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawInput, sentBy, senderContext, parsed: parsedJob }),
      });

      if (!generateRes.ok) {
        const errData = (await generateRes.json().catch(() => ({ error: "Generation failed" }))) as {
          error?: string;
        };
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
              const parsed = JSON.parse(data) as {
                chunk?: string;
                job?: { id: string };
                error?: string;
              };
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
        setStage("error");
        setErrorMessage(String(err));
      }
    }

    return () => {
      isMounted = false;
    };
  };

  useEffect(() => {
    if (!inputPayload) {
      navigate("/");
      return;
    }
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (needsManualPaste) {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-24 flex flex-col items-center gap-6">
        <AlertCircle className="w-12 h-12 text-amber-500" />
        <h2 className="text-2xl font-serif font-bold text-foreground text-center">
          Couldn't fetch that URL automatically
        </h2>
        <p className="text-muted-foreground text-center text-sm max-w-md">
          Some job pages block automated fetches. Paste the job description or message text below
          and we'll generate your kit from that.
        </p>
        <Textarea
          className="w-full min-h-[200px] font-mono text-sm bg-white"
          placeholder="Paste the job description, LinkedIn post, or WhatsApp message here..."
          value={manualContent}
          onChange={(e) => setManualContent(e.target.value)}
          autoFocus
        />
        <div className="flex gap-3 w-full">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigate("/")}
          >
            Back
          </Button>
          <Button
            className="flex-1"
            disabled={!manualContent.trim()}
            onClick={() => run(manualContent)}
          >
            Generate Kit
          </Button>
        </div>
      </div>
    );
  }

  if (stage === "error") {
    return (
      <div className="container mx-auto max-w-2xl px-4 py-24 flex flex-col items-center gap-6">
        <AlertCircle className="w-12 h-12 text-destructive" />
        <h2 className="text-2xl font-serif font-bold text-foreground text-center">
          Something went wrong
        </h2>
        <p className="text-muted-foreground text-center text-sm max-w-md">{errorMessage}</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate("/")}>
            Start over
          </Button>
          <Button onClick={() => run()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-24 flex flex-col items-center">
      {stage === "done" ? (
        <CheckCircle2 className="w-12 h-12 text-primary mb-8" />
      ) : (
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-8" />
      )}

      <h2 className="text-3xl font-serif font-bold text-foreground mb-3">
        {stage === "done" ? "Done! Taking you to your kit" : "Brewing your outreach..."}
      </h2>

      <div className="flex items-center gap-2 mb-10 flex-wrap justify-center">
        {(["fetching", "parsing", "writing"] as const).map((s) => (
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

      {streamedText ? (
        <div className="w-full bg-white border border-border p-6 rounded-lg shadow-sm min-h-[260px] font-mono text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed relative overflow-hidden">
          {streamedText}
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
        </div>
      ) : (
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
