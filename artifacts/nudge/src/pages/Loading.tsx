import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey, getListJobsQueryKey } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertCircle, FileText } from "lucide-react";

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

async function readSSEStream(
  response: Response,
  onChunk: (text: string) => void,
  onDone: () => void
): Promise<{ jobId: string | null }> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let jobId: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") {
        onDone();
      } else if (data.startsWith("{")) {
        let parsed: { chunk?: string; job?: { id: string }; error?: string; warning?: string };
        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }
        if (parsed.chunk) {
          onChunk(parsed.chunk);
        }
        if (parsed.job) {
          jobId = parsed.job.id;
        }
        if (parsed.error) {
          throw new Error(parsed.error);
        }
      }
    }
  }

  return { jobId };
}

type ParsedJob = {
  company: string;
  role: string;
  actionType: string;
  contactPerson: string | null;
  sourcePlatform: string;
};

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

  // Batch generation state
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchDone, setBatchDone] = useState(0);
  const [batchMode, setBatchMode] = useState(false);

  const run = async (overrideContent?: string) => {
    if (!inputPayload) return;
    setStage("fetching");
    setErrorMessage("");
    setStreamedText("");
    setNeedsManualPaste(false);
    setBatchTotal(0);
    setBatchDone(0);
    setBatchMode(false);

    const { rawInput, sentBy, senderContext, imageBase64 } = inputPayload;
    const baseUrl = import.meta.env.BASE_URL;

    let content = overrideContent ?? rawInput;
    let isMounted = true;

    try {
      if (!overrideContent && imageBase64) {
        setStage("parsing");

        const parseRes = await fetch(`${baseUrl}api/jobs/parse-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64, sentBy, senderContext }),
        });

        if (!parseRes.ok) {
          const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
          const errMsg = parseErr?.error ?? "Could not read the screenshot";
          setStage("error");
          setErrorMessage(errMsg + ". Try uploading a clearer image or pasting text instead.");
          return;
        }

        const parseData = await parseRes.json() as { jobs?: ParsedJob[] } | ParsedJob;

        // Normalize: handle both new array format and old single-object format
        let jobs: ParsedJob[];
        if ("jobs" in parseData && Array.isArray(parseData.jobs)) {
          jobs = parseData.jobs;
        } else if ("company" in parseData && "role" in parseData) {
          jobs = [parseData as ParsedJob];
        } else {
          setStage("error");
          setErrorMessage("Could not parse job info from the image.");
          return;
        }

        if (jobs.length === 0) {
          setStage("error");
          setErrorMessage("No job opportunities found in the image. Try a screenshot with clearer job details.");
          return;
        }

        if (!isMounted) return;

        if (jobs.length === 1) {
          // Single job: existing flow
          setStage("writing");
          const generateRes = await fetch(`${baseUrl}api/jobs/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rawInput: "Screenshot upload", sentBy, senderContext, parsed: jobs[0] }),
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

          const { jobId } = await readSSEStream(
            generateRes,
            (chunk) => setStreamedText((prev) => prev + chunk),
            () => {
              setStage("done");
              queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
              queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
            }
          );

          if (jobId) {
            setInputPayload(null);
            if (isMounted) navigate(`/kit/${jobId}`);
          }
          return;
        }

        // Multiple jobs: batch generation
        setBatchMode(true);
        setBatchTotal(jobs.length);
        setBatchDone(0);
        setStage("writing");

        const createdJobIds: string[] = [];
        const failedJobs: string[] = [];

        for (let i = 0; i < jobs.length; i++) {
          if (!isMounted) return;

          const job = jobs[i];
          setBatchDone(i);

          try {
            const generateRes = await fetch(`${baseUrl}api/jobs/generate`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                rawInput: "Screenshot upload",
                sentBy,
                senderContext,
                parsed: job,
              }),
            });

            if (generateRes.status === 402) {
              // Kit limit reached mid-batch
              toast({
                title: "Kit limit reached",
                description: `${createdJobIds.length} kit${createdJobIds.length > 1 ? "s" : ""} created. Subscribe to generate more.`,
              });
              break;
            }

            if (!generateRes.ok) {
              failedJobs.push(`${job.company} - ${job.role}`);
              continue;
            }

            const { jobId } = await readSSEStream(
              generateRes,
              () => {}, // No streaming UI for batch mode
              () => {}
            );

            if (jobId) {
              createdJobIds.push(jobId);
            }
          } catch (err) {
            failedJobs.push(`${job.company} - ${job.role}`);
            console.error("Batch generation error for job:", job, err);
          }
        }

        if (!isMounted) return;

        setBatchDone(createdJobIds.length);
        setStage("done");
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });

        setInputPayload(null);

        if (createdJobIds.length > 0) {
          const successMsg = `${createdJobIds.length} kit${createdJobIds.length > 1 ? "s" : ""} created`;
          const failMsg = failedJobs.length > 0
            ? ` (${failedJobs.length} skipped)`
            : "";
          toast({ title: successMsg + failMsg, description: "Check your Board to see all kits." });
          navigate("/board");
        } else {
          setStage("error");
          setErrorMessage(failedJobs.length > 0
            ? `Could not generate kits for: ${failedJobs.join(", ")}. Try again or paste text directly.`
            : "Could not generate any kits. Please try again."
          );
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

      let parsedJob: ParsedJob | undefined;

      const parseRes = await fetch(`${baseUrl}api/jobs/parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, sentBy, senderContext }),
      });

      if (parseRes.ok) {
        parsedJob = await parseRes.json() as ParsedJob;
      } else {
        const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
        const errMsg = parseErr?.error ?? "Could not parse job info";
        setStage("error");
        setErrorMessage(errMsg + ". Please check the content and try again.");
        return;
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

      const { jobId } = await readSSEStream(
        generateRes,
        (chunk) => setStreamedText((prev) => prev + chunk),
        () => {
          setStage("done");
          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
        }
      );

      if (jobId) {
        setInputPayload(null);
        if (isMounted) navigate(`/kit/${jobId}`);
      }
    } catch (err) {
      if (isMounted) {
        setStage("error");
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg.startsWith("Error: ") ? msg.slice(7) : msg);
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
    <div className="container mx-auto max-w-3xl px-4 py-16 sm:py-24 flex flex-col items-center">
      {stage === "done" ? (
        <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12 text-primary mb-6 sm:mb-8" />
      ) : (
        <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-primary animate-spin mb-6 sm:mb-8" />
      )}

      <h2 className="text-xl sm:text-3xl font-serif font-bold text-foreground mb-3 text-center">
        {stage === "done"
          ? batchMode
            ? `${batchDone} kit${batchDone > 1 ? "s" : ""} created!`
            : "Done! Taking you to your kit"
          : batchMode
            ? `Generating kit ${Math.min(batchDone + 1, batchTotal)} of ${batchTotal}...`
            : "Brewing your outreach..."}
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
            {batchMode && s === "writing"
              ? `Generating ${batchTotal} kit${batchTotal > 1 ? "s" : ""}...`
              : STAGE_LABELS[s]}
          </span>
        ))}
      </div>

      {batchMode && stage === "writing" && batchTotal > 1 && (
        <div className="w-full max-w-md mb-6">
          <div className="flex justify-between text-sm text-muted-foreground mb-2">
            <span>Progress</span>
            <span>{batchDone} / {batchTotal}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${(batchDone / batchTotal) * 100}%` }}
            />
          </div>
        </div>
      )}

      {batchMode && stage === "done" ? (
        <div className="w-full flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileText className="w-5 h-5 text-primary" />
            <span className="text-sm">All kits are on your Board</span>
          </div>
        </div>
      ) : streamedText ? (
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
