import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTodaysNudge,
  usePassJob,
  useUpdateJob,
  useSnoozeJob,
  getGetTodaysNudgeQueryKey,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetJobQueryKey,
  getGetSessionQueryKey,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
  Briefcase,
  ArrowRight,
  CheckCheck,
  X,
  Copy,
  Mail,
  Users,
  FileText,
  Clock,
  Sparkles,
  Zap,
  Plus,
  Moon,
} from "lucide-react";
import { format } from "date-fns";
import { JobTrackBadge } from "@/components/JobTrack";
import { AffirmationBanner } from "@/components/AffirmationBanner";

const actionLabel: Record<string, string> = {
  apply: "Apply",
  connect: "Connect",
  refer: "Refer",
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

  const updateJob = useUpdateJob();
  const passJob = usePassJob();
  const snoozeJob = useSnoozeJob();

  const [showPass, setShowPass] = useState(false);
  const [passMessage, setPassMessage] = useState("");

  if (isLoading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center text-muted-foreground">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 animate-pulse text-primary" />
          Finding your today's nudge...
        </div>
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Card className="w-full max-w-md mx-4 text-center shadow-lg border-primary/10">
          <CardContent className="pt-8 pb-8">
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="text-xl font-serif font-bold text-foreground mb-2">
              All caught up!
            </h2>
            <p className="text-muted-foreground mb-6 text-sm leading-relaxed">
              No jobs need action today. Keep the momentum going — add a new opportunity to stay in the game.
            </p>
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => navigate("/")}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                Dump a new job
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/board")}
              >
                View Board
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleMarkApplied = () => {
    updateJob.mutate(
      { id: job.id, data: { status: "applied" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetTodaysNudgeQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getListJobsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getGetBoardStatsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getGetSessionQueryKey(),
          });
          toast({
            title: "Marked as Applied",
            description: "Great work! Onto the next one.",
          });
        },
      }
    );
  };

  const handleSaveForLater = () => {
    updateJob.mutate(
      { id: job.id, data: { status: "in_progress" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetTodaysNudgeQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getListJobsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getGetBoardStatsQueryKey(),
          });
          toast({ title: "Saved for later" });
        },
      }
    );
  };

  const handlePass = () => {
    const friendName = job.sentBy || "there";
    const defaultMessage =
      passMessage ||
      `Hey ${friendName}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`;

    passJob.mutate(
      { id: job.id, data: { sentBy: friendName, message: defaultMessage } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetTodaysNudgeQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getListJobsQueryKey(),
          });
          queryClient.invalidateQueries({
            queryKey: getGetBoardStatsQueryKey(),
          });
          toast({
            title: "Passed on this one",
            description: "Decline message ready to copy. No guilt needed.",
          });
          setShowPass(false);
        },
      }
    );
  };

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${type} copied to clipboard` });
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
    <div className="container mx-auto max-w-3xl px-4 py-8">
      <AffirmationBanner />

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
              <div className="flex items-center gap-2 mb-2">
                <Badge
                  variant="outline"
                  className="uppercase tracking-wider text-xs bg-primary/5 text-primary border-primary/20"
                >
                  {actionLabel[job.actionType] ?? job.actionType}
                </Badge>
                <JobTrackBadge track={job.jobTrack} />
                {job.sentBy && (
                  <Badge
                    variant="outline"
                    className="text-xs border-blue-200 text-blue-700 bg-blue-50"
                  >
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
                {job.contactPerson ? ` · ${job.contactPerson}` : ""}
              </div>
            </div>
          </div>
          {job.senderContext && (
            <p className="text-sm text-muted-foreground mt-2 italic border-l-2 border-primary/20 pl-3">
              &ldquo;{job.senderContext}&rdquo;
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Cold Outreach */}
          <div className="rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                Cold Outreach
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(job.coldOutreach, "Cold outreach")}
              >
                <Copy className="w-4 h-4 mr-1.5" /> Copy
              </Button>
            </div>
            <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap font-sans">
              {job.coldOutreach}
            </p>
          </div>

          {/* Referral Ask */}
          {job.referralAsk && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  Referral Ask
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleCopy(job.referralAsk!, "Referral ask")
                  }
                >
                  <Copy className="w-4 h-4 mr-1.5" /> Copy
                </Button>
              </div>
              <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap font-sans">
                {job.referralAsk}
              </p>
            </div>
          )}

          {/* Resume To-Do */}
          <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-4">
            <h3 className="font-semibold text-sm flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-purple-600" />
              Resume To-Do
            </h3>
            <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap font-sans">
              {job.resumeTodo}
            </p>
          </div>

          {/* Follow-up */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4" />
            Follow-up reminder:
            <span className="text-foreground font-semibold">
              {format(new Date(job.followUpDate), "MMMM d, yyyy")}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <Button
          onClick={handleMarkApplied}
          disabled={updateJob.isPending}
          className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 flex-1"
          size="lg"
        >
          <CheckCheck className="w-5 h-5" />
          Mark as Applied
        </Button>
        <Button
          variant="outline"
          onClick={handleSaveForLater}
          disabled={updateJob.isPending}
          className="gap-2 flex-1"
          size="lg"
        >
          <ArrowRight className="w-5 h-5" />
          Save for Later
        </Button>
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
      </div>

      <Button
        variant="ghost"
        onClick={handleSnooze}
        disabled={snoozeJob.isPending}
        className="gap-2 w-full mt-2 text-muted-foreground hover:text-foreground"
      >
        <Moon className="w-4 h-4" />
        Not today — remind me tomorrow
      </Button>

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
              This archives the card and drafts a polite reply you can send to
              your friend. No guilt, no loose ends.
            </p>
            <Textarea
              value={
                passMessage ||
                `Hey ${job.sentBy || "there"}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`
              }
              onChange={(e) => setPassMessage(e.target.value)}
              className="min-h-[100px] text-sm"
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                variant="destructive"
                onClick={handlePass}
                disabled={passJob.isPending}
                className="gap-2"
              >
                <X className="w-4 h-4" />
                Archive & Copy Message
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
