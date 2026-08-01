import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey, getListJobsQueryKey } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

type Stage = "fetching" | "parsing" | "saving" | "done" | "error";

const STAGE_LABELS: Record<"fetching" | "parsing" | "saving", string> = {
  fetching: "Fetching job details...",
  parsing: "Understanding the opportunity...",
  saving: "Adding to your pipeline...",
};

function isUrl(str: string): boolean {
  try {
    const url = new URL(str.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

type ParsedJob = {
  company: string;
  role: string;
  contactPerson: string | null;
  jobTrack?: string;
};

export default function Loading() {
  const [, navigate] = useLocation();
  const { inputPayload, setInputPayload } = useKitContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [stage, setStage] = useState<Stage>("fetching");
  const [errorMessage, setErrorMessage] = useState("");
  const [needsManualPaste, setNeedsManualPaste] = useState(false);
  const [manualContent, setManualContent] = useState("");

  // Batch creation state (multi-job screenshots)
  const [batchTotal, setBatchTotal] = useState(0);
  const [batchDone, setBatchDone] = useState(0);
  const [batchMode, setBatchMode] = useState(false);

  const createJob = async (rawInput: string, jobUrl: string | null, sentBy?: string | null, senderContext?: string | null, parsed?: ParsedJob) => {
    const baseUrl = import.meta.env.BASE_URL;
    const res = await fetch(`${baseUrl}api/jobs/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawInput, jobUrl, sentBy, senderContext, parsed }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({ error: "Could not add job" }))) as { error?: string };
      throw new Error(errData?.error ?? "Could not add job");
    }
    return (await res.json()) as { id: string };
  };

  const run = async (overrideContent?: string) => {
    if (!inputPayload) return;
    setStage("fetching");
    setErrorMessage("");
    setNeedsManualPaste(false);
    setBatchTotal(0);
    setBatchDone(0);
    setBatchMode(false);

    const { rawInput, sentBy, senderContext, imageBase64, jobTrackOverride } = inputPayload;
    const baseUrl = import.meta.env.BASE_URL;

    let isMounted = true;

    try {
      if (!overrideContent && imageBase64) {
        setStage("parsing");

        const parseRes = await fetch(`${baseUrl}api/jobs/parse-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64 }),
        });

        if (!parseRes.ok) {
          const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
          const errMsg = parseErr?.error ?? "Could not read the screenshot";
          setStage("error");
          setErrorMessage(errMsg + ". Try uploading a clearer image or pasting text instead.");
          return;
        }

        const parseData = await parseRes.json() as { jobs?: ParsedJob[] };
        let jobs: ParsedJob[] = Array.isArray(parseData.jobs) ? parseData.jobs : [];

        if (jobs.length === 0) {
          setStage("error");
          setErrorMessage("No job opportunities found in the image. Try a screenshot with clearer job details.");
          return;
        }

        if (jobTrackOverride) {
          jobs = jobs.map((j) => ({ ...j, jobTrack: jobTrackOverride }));
        }

        if (!isMounted) return;
        setStage("saving");

        if (jobs.length === 1) {
          const job = await createJob("Screenshot upload", null, sentBy, senderContext, jobs[0]);
          setStage("done");
          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          setInputPayload(null);
          if (isMounted) navigate(`/job/${job.id}`);
          return;
        }

        // Multiple jobs: batch creation
        setBatchMode(true);
        setBatchTotal(jobs.length);
        setBatchDone(0);

        const createdJobIds: string[] = [];
        const failedJobs: string[] = [];

        for (let i = 0; i < jobs.length; i++) {
          if (!isMounted) return;
          const job = jobs[i];
          setBatchDone(i);
          try {
            const created = await createJob("Screenshot upload", null, sentBy, senderContext, job);
            createdJobIds.push(created.id);
          } catch (err) {
            failedJobs.push(`${job.company} - ${job.role}`);
            console.error("Batch creation error for job:", job, err);
          }
        }

        if (!isMounted) return;

        setBatchDone(createdJobIds.length);
        setStage("done");
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });

        setInputPayload(null);

        if (createdJobIds.length > 0) {
          const successMsg = `${createdJobIds.length} job${createdJobIds.length > 1 ? "s" : ""} added`;
          const failMsg = failedJobs.length > 0 ? ` (${failedJobs.length} skipped)` : "";
          toast({ title: successMsg + failMsg, description: "Check your Board to see them all." });
          navigate("/board");
        } else {
          setStage("error");
          setErrorMessage(failedJobs.length > 0
            ? `Could not add: ${failedJobs.join(", ")}. Try again or paste text directly.`
            : "Could not add any jobs. Please try again."
          );
        }
        return;
      }

      let content = overrideContent ?? rawInput;
      const jobUrl = !overrideContent && isUrl(rawInput) ? rawInput.trim() : null;

      if (jobUrl) {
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
        body: JSON.stringify({ content }),
      });

      if (parseRes.ok) {
        parsedJob = await parseRes.json() as ParsedJob;
        if (jobTrackOverride) {
          parsedJob = { ...parsedJob, jobTrack: jobTrackOverride };
        }
      } else {
        const parseErr = await parseRes.json().catch(() => ({})) as { error?: string };
        const errMsg = parseErr?.error ?? "Could not parse job info";
        setStage("error");
        setErrorMessage(errMsg + ". Please check the content and try again.");
        return;
      }

      if (!isMounted) return;
      setStage("saving");

      const job = await createJob(rawInput, jobUrl, sentBy, senderContext, parsedJob);
      setStage("done");
      queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
      queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
      setInputPayload(null);
      if (isMounted) navigate(`/job/${job.id}`);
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
      navigate("/dump");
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
          Some job pages block automated fetches. Paste the job description below
          and we'll add it from that.
        </p>
        <Textarea
          className="w-full min-h-[200px] font-mono text-sm bg-white"
          placeholder="Paste the job description here..."
          value={manualContent}
          onChange={(e) => setManualContent(e.target.value)}
          autoFocus
        />
        <div className="flex gap-3 w-full">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => navigate("/dump")}
          >
            Back
          </Button>
          <Button
            className="flex-1"
            disabled={!manualContent.trim()}
            onClick={() => run(manualContent)}
          >
            Add to Pipeline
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
          <Button variant="outline" onClick={() => navigate("/dump")}>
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
            ? `${batchDone} job${batchDone > 1 ? "s" : ""} added!`
            : "Added to your pipeline"
          : batchMode
            ? `Adding job ${Math.min(batchDone + 1, batchTotal)} of ${batchTotal}...`
            : "One sec..."}
      </h2>

      <div className="flex items-center gap-2 mb-10 flex-wrap justify-center">
        {(["fetching", "parsing", "saving"] as const).map((s) => (
          <span
            key={s}
            className={`text-sm px-3 py-1 rounded-full transition-colors font-medium ${
              stage === s
                ? "bg-primary text-primary-foreground"
                : stage === "done" ||
                  (s === "fetching" && ["parsing", "saving"].includes(stage)) ||
                  (s === "parsing" && stage === "saving")
                ? "bg-primary/15 text-primary"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {batchMode && s === "saving"
              ? `Adding ${batchTotal} job${batchTotal > 1 ? "s" : ""}...`
              : STAGE_LABELS[s]}
          </span>
        ))}
      </div>

      {batchMode && stage === "saving" && batchTotal > 1 && (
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
    </div>
  );
}
