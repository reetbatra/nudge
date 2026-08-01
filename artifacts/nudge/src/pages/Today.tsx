import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTodaysNudge,
  usePassJob,
  useUpdateJob,
  useSnoozeJob,
  useGetSession,
  getGetTodaysNudgeQueryKey,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetJobQueryKey,
  getGetSessionQueryKey,
} from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
  Briefcase,
  CheckCheck,
  X,
  Users,
  FileText,
  Send,
  ExternalLink,
  Plus,
  Moon,
  CheckCircle2,
  Circle,
  ArrowUpRight,
} from "lucide-react";
import { JobTrackBadge } from "@/components/JobTrack";
import { AffirmationBanner } from "@/components/AffirmationBanner";
import { WelcomeBackBanner } from "@/components/WelcomeBackBanner";

// A gap this size is worth acknowledging without being naggy about shorter
// day-to-day absences — see CLAUDE.md guardrail on no-guilt copy.
const WELCOME_BACK_THRESHOLD_DAYS = 3;

type StepId = "referral" | "resume" | "apply";

const STEP_META: Record<StepId, { label: string; icon: typeof Users; color: string }> = {
  referral: { label: "Get a Referral", icon: Users, color: "text-blue-600" },
  resume: { label: "Tailor Resume", icon: FileText, color: "text-purple-600" },
  apply: { label: "Apply", icon: Send, color: "text-green-600" },
};

export default function Today() {
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const {
    data: job,
    isLoading,
    isError,
  } = useGetTodaysNudge({
    query: {
      queryKey: getGetTodaysNudgeQueryKey(),
      retry: false,
    },
  });
  const { data: session } = useGetSession();

  const daysSinceLastVisit = session?.daysSinceLastVisit;
  const showWelcomeBack =
    daysSinceLastVisit != null && daysSinceLastVisit >= WELCOME_BACK_THRESHOLD_DAYS;

  const updateJob = useUpdateJob();
  const passJob = usePassJob();
  const snoozeJob = useSnoozeJob();

  const [showPass, setShowPass] = useState(false);
  const [passMessage, setPassMessage] = useState("");

  if (isLoading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center text-muted-foreground">
        Finding your today's nudge...
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Card className="w-full max-w-md mx-4 text-center shadow-lg border-primary/10">
          <CardContent className="pt-8 pb-8">
            {showWelcomeBack && (
              <div className="mb-4 text-left">
                <WelcomeBackBanner days={daysSinceLastVisit as number} />
              </div>
            )}
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="text-xl font-serif font-bold text-foreground mb-2">
              All caught up!
            </h2>
            <p className="text-muted-foreground mb-6 text-sm leading-relaxed">
              No jobs need action today. Keep the momentum going — add a new opportunity to stay in the game.
            </p>
            <div className="flex flex-col gap-3">
              <Button onClick={() => navigate("/dump")} className="gap-2">
                <Plus className="w-4 h-4" />
                Add a job
              </Button>
              <Button variant="outline" onClick={() => navigate("/board")}>
                View Pipeline
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const nextStep: StepId = !job.referralDone ? "referral" : !job.resumeDone ? "resume" : "apply";
  const meta = STEP_META[nextStep];
  const StepIcon = meta.icon;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetTodaysNudgeQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetBoardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
    queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
  };

  const handleCompleteStep = () => {
    const data =
      nextStep === "referral"
        ? { referralDone: true }
        : nextStep === "resume"
        ? { resumeDone: true }
        : { applied: true };

    updateJob.mutate(
      { id: job.id, data },
      {
        onSuccess: () => {
          invalidateAll();
          toast({
            title: nextStep === "apply" ? "Marked as Applied" : "Nice — one step closer",
            description: nextStep === "apply" ? "Great work! Onto the next one." : undefined,
          });
        },
      }
    );
  };

  const handlePass = () => {
    const friendName = job.sentBy || undefined;
    const defaultMessage = passMessage || undefined;

    passJob.mutate(
      { id: job.id, data: { sentBy: friendName || "", message: defaultMessage } },
      {
        onSuccess: () => {
          invalidateAll();
          toast({
            title: "Passed on this one",
            description: "No guilt needed.",
          });
          setShowPass(false);
        },
      }
    );
  };

  const handleSnooze = () => {
    snoozeJob.mutate(
      { id: job.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTodaysNudgeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({
            title: "Not today — see you tomorrow",
            description: "No status change, no guilt. It'll be back when you're ready.",
          });
        },
      }
    );
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-8">
      {showWelcomeBack ? (
        <WelcomeBackBanner days={daysSinceLastVisit as number} />
      ) : (
        <AffirmationBanner />
      )}

      {/* Page header */}
      <div className="mb-4 sm:mb-6 text-center">
        <Badge
          variant="secondary"
          className="uppercase tracking-wider text-xs bg-primary/10 text-primary border-primary/20 mb-2 sm:mb-3"
        >
          Today's Nudge
        </Badge>
        <h1 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
          This is your job for today.
        </h1>
        <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
          One card. One action. Done for the day.
        </p>
      </div>

      {/* Single job card */}
      <Card className="shadow-lg border-primary/10 mb-6 sm:mb-8">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <JobTrackBadge track={job.jobTrack} />
                {job.sentBy && (
                  <Badge variant="outline" className="text-xs border-blue-200 text-blue-700 bg-blue-50">
                    From {job.sentBy}
                  </Badge>
                )}
              </div>
              <CardTitle className="text-xl font-serif leading-tight">
                {job.role}
              </CardTitle>
              <div className="flex items-center text-muted-foreground mt-1">
                <Briefcase className="w-4 h-4 mr-1.5" />
                {job.company}
              </div>
            </div>
          </div>
          {job.senderContext && (
            <p className="text-sm text-muted-foreground mt-2 italic border-l-2 border-primary/20 pl-3">
              &ldquo;{job.senderContext}&rdquo;
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Progress dots */}
          <div className="flex items-center gap-4 text-xs">
            {(Object.keys(STEP_META) as StepId[]).map((s) => {
              const done = s === "referral" ? job.referralDone : s === "resume" ? job.resumeDone : job.appliedAt != null;
              return (
                <span key={s} className={`flex items-center gap-1.5 ${done ? "text-primary" : "text-muted-foreground"}`}>
                  {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                  {STEP_META[s].label}
                </span>
              );
            })}
          </div>

          {/* Next step focus */}
          <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-5">
            <div className="flex items-center gap-2 mb-3">
              <StepIcon className={`w-5 h-5 ${meta.color}`} />
              <h3 className="font-semibold text-foreground">Next: {meta.label}</h3>
            </div>

            {nextStep === "referral" && (
              <p className="text-sm text-muted-foreground mb-4">
                {job.contactPerson
                  ? `Reach out to ${job.contactPerson} and ask for a referral.`
                  : "Find someone at this company and ask for a referral."}
              </p>
            )}
            {nextStep === "resume" && (
              <p className="text-sm text-muted-foreground mb-4">
                Tailor your resume for this role, then mark it done.
              </p>
            )}
            {nextStep === "apply" && (
              <div className="mb-4">
                {job.jobUrl ? (
                  <a
                    href={job.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline font-medium"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open the application page
                  </a>
                ) : (
                  <p className="text-sm text-muted-foreground">Submit the application, then mark it done.</p>
                )}
              </div>
            )}

            <Button
              onClick={handleCompleteStep}
              disabled={updateJob.isPending}
              className="gap-2 w-full sm:w-auto"
            >
              <CheckCheck className="w-4 h-4" />
              {nextStep === "referral" ? "Mark Referral Done" : nextStep === "resume" ? "Mark Resume Ready" : "Mark as Applied"}
            </Button>
          </div>

          <Link
            href={`/job/${job.id}`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            View full pipeline <ArrowUpRight className="w-3 h-3" />
          </Link>
        </CardContent>
      </Card>

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <Button
          variant="outline"
          onClick={() => setShowPass(true)}
          disabled={passJob.isPending}
          className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/5 flex-1"
          size="lg"
        >
          <X className="w-5 h-5" />
          Not for Me
        </Button>
        <Button
          variant="ghost"
          onClick={handleSnooze}
          disabled={snoozeJob.isPending}
          className="gap-2 flex-1 text-muted-foreground hover:text-foreground"
          size="lg"
        >
          <Moon className="w-4 h-4" />
          Not today
        </Button>
      </div>

      {/* Pass dialog inline */}
      {showPass && (
        <Card className="mt-4 sm:mt-6 border-destructive/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-serif">
              Pass on this opportunity
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Archives the card. No guilt, no loose ends.
              {job.sentBy && " Optionally draft a reply to send your friend:"}
            </p>
            {job.sentBy && (
              <Textarea
                value={passMessage}
                onChange={(e) => setPassMessage(e.target.value)}
                placeholder={`Hey ${job.sentBy}, thanks for sending this — not quite the right fit right now.`}
                className="min-h-[100px] text-sm"
              />
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                variant="destructive"
                onClick={handlePass}
                disabled={passJob.isPending}
                className="gap-2"
              >
                <X className="w-4 h-4" />
                Archive
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowPass(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
