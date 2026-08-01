import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetJob,
  useUpdateJob,
  usePassJob,
  getGetJobQueryKey,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetSessionQueryKey,
  getGetTodaysNudgeQueryKey,
} from "@workspace/api-client-react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
  Briefcase,
  Users,
  FileText,
  Send,
  ExternalLink,
  Pencil,
  Check,
  X,
  CheckCircle2,
  XCircle,
  RotateCcw,
} from "lucide-react";
import { format } from "date-fns";
import { JobTrackBadge } from "@/components/JobTrack";

function StepCard({
  step,
  icon,
  color,
  title,
  done,
  onToggle,
  pending,
  children,
}: {
  step: number;
  icon: React.ReactNode;
  color: string;
  title: string;
  done: boolean;
  onToggle: () => void;
  pending: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Card className={`shadow-sm relative overflow-hidden transition-colors ${done ? "border-primary/30 bg-primary/5" : "border-border"}`}>
      <div className={`absolute top-0 left-0 w-1 h-full ${color}`} />
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="font-serif text-lg flex items-center gap-2">
            <span className="text-xs font-sans font-normal text-muted-foreground">Step {step}</span>
            {icon}
            {title}
          </CardTitle>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <span className={`text-xs font-medium ${done ? "text-primary" : "text-muted-foreground"}`}>
              {done ? "Done" : "Mark done"}
            </span>
            <Checkbox
              checked={done}
              disabled={pending}
              onCheckedChange={onToggle}
              className="border-primary/40 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
            />
          </label>
        </div>
      </CardHeader>
      {children && <CardContent className="pt-0">{children}</CardContent>}
    </Card>
  );
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: job, isLoading } = useGetJob(id || "", {
    query: { queryKey: getGetJobQueryKey(id || ""), enabled: !!id },
  });

  const updateJob = useUpdateJob();
  const passJob = usePassJob();

  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [editingContact, setEditingContact] = useState(false);
  const [contactDraft, setContactDraft] = useState("");
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [passMessage, setPassMessage] = useState("");

  if (isLoading) {
    return (
      <div className="p-24 text-center text-muted-foreground font-medium">
        Loading job...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-24 text-center text-destructive font-medium">
        Job not found.
      </div>
    );
  }

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetBoardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTodaysNudgeQueryKey() });
  };

  const patch = (data: Parameters<typeof updateJob.mutate>[0]["data"], successTitle?: string) => {
    updateJob.mutate(
      { id: job.id, data },
      {
        onSuccess: () => {
          invalidateAll();
          if (successTitle) toast({ title: successTitle });
        },
      }
    );
  };

  const handleToggleReferral = () => patch({ referralDone: !job.referralDone }, !job.referralDone ? "Referral done" : undefined);
  const handleToggleResume = () => patch({ resumeDone: !job.resumeDone }, !job.resumeDone ? "Resume ready" : undefined);
  const handleToggleApplied = () => {
    const nowApplied = job.appliedAt == null;
    patch({ applied: nowApplied }, nowApplied ? "Marked as Applied" : undefined);
    if (nowApplied) navigate("/board");
  };

  const saveUrl = () => {
    patch({ jobUrl: urlDraft.trim() || null });
    setEditingUrl(false);
  };
  const saveContact = () => {
    patch({ contactPerson: contactDraft.trim() || null });
    setEditingContact(false);
  };
  const saveNote = () => {
    patch({ referralNote: noteDraft.trim() || null });
    setEditingNote(false);
  };

  const handleMarkRejected = () => patch({ status: "rejected" }, "Marked as Rejected");
  const handleUnreject = () => patch({ status: "applied" }, "Moved back to Applied");

  const handlePass = () => {
    const defaultMessage = passMessage || undefined;
    passJob.mutate(
      { id: job.id, data: { sentBy: job.sentBy || "", message: defaultMessage } },
      {
        onSuccess: () => {
          invalidateAll();
          toast({ title: "Passed on this one", description: "Archived. No guilt needed." });
          navigate("/board");
        },
      }
    );
  };

  return (
    <div className="container mx-auto max-w-3xl px-3 sm:px-4 py-6 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6 mb-6 sm:mb-8">
        <div>
          <div className="flex items-center gap-2 sm:gap-3 mb-2 flex-wrap">
            <h1 className="text-xl sm:text-3xl font-serif font-bold text-foreground">
              {job.role}
            </h1>
            <JobTrackBadge track={job.jobTrack} />
            {job.status === "rejected" ? (
              <Badge variant="secondary" className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
                <XCircle className="w-3 h-3" /> Rejected
              </Badge>
            ) : (
              job.appliedAt && (
                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Applied
                </Badge>
              )
            )}
          </div>
          <div className="text-lg text-muted-foreground flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            {job.company}
          </div>
          {job.sentBy && (
            <p className="text-sm text-muted-foreground mt-1">
              Forwarded by <span className="font-medium text-foreground">{job.sentBy}</span>
              {job.senderContext ? ` said "${job.senderContext}"` : ""}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto shrink-0">
          {job.appliedAt && job.status !== "rejected" && (
            <Button
              variant="outline"
              onClick={handleMarkRejected}
              disabled={updateJob.isPending}
              className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50 w-full sm:w-auto"
            >
              <XCircle className="w-4 h-4" />
              Rejected
            </Button>
          )}
          {job.status === "rejected" && (
            <Button
              variant="outline"
              onClick={handleUnreject}
              disabled={updateJob.isPending}
              className="gap-2 w-full sm:w-auto"
            >
              <RotateCcw className="w-4 h-4" />
              Move Back to Applied
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setShowPass(true)}
            disabled={passJob.isPending || job.isArchived}
            className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/5 w-full sm:w-auto"
          >
            <X className="w-4 h-4" />
            Not for Me
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-5">
        <StepCard
          step={1}
          icon={<Users className="w-4 h-4 text-blue-500" />}
          color="bg-blue-500"
          title="Get a Referral"
          done={job.referralDone}
          onToggle={handleToggleReferral}
          pending={updateJob.isPending}
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground shrink-0">Ask:</span>
              {editingContact ? (
                <div className="flex items-center gap-2 flex-1">
                  <Input
                    value={contactDraft}
                    onChange={(e) => setContactDraft(e.target.value)}
                    placeholder="Who do you know here?"
                    className="h-8 text-sm"
                    autoFocus
                  />
                  <Button size="sm" variant="ghost" onClick={saveContact}><Check className="w-3.5 h-3.5" /></Button>
                </div>
              ) : (
                <button
                  onClick={() => { setContactDraft(job.contactPerson || ""); setEditingContact(true); }}
                  className="flex items-center gap-1.5 text-foreground/90 hover:text-primary transition-colors"
                >
                  {job.contactPerson || <span className="text-muted-foreground italic">no one yet</span>}
                  <Pencil className="w-3 h-3 opacity-50" />
                </button>
              )}
            </div>
            {editingNote ? (
              <div className="space-y-2">
                <Textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Any notes — who you asked, when, status..."
                  className="min-h-[80px] text-sm"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveNote}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingNote(false)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => { setNoteDraft(job.referralNote || ""); setEditingNote(true); }}
                className="text-sm text-left w-full text-foreground/80 hover:text-primary transition-colors"
              >
                {job.referralNote || <span className="text-muted-foreground italic">+ add a note</span>}
              </button>
            )}
          </div>
        </StepCard>

        <StepCard
          step={2}
          icon={<FileText className="w-4 h-4 text-purple-500" />}
          color="bg-purple-500"
          title="Tailor Resume"
          done={job.resumeDone}
          onToggle={handleToggleResume}
          pending={updateJob.isPending}
        />

        <StepCard
          step={3}
          icon={<Send className="w-4 h-4 text-green-600" />}
          color="bg-green-600"
          title="Apply"
          done={job.appliedAt != null}
          onToggle={handleToggleApplied}
          pending={updateJob.isPending}
        >
          <div className="space-y-2">
            {editingUrl ? (
              <div className="flex items-center gap-2">
                <Input
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://..."
                  className="h-8 text-sm"
                  autoFocus
                />
                <Button size="sm" variant="ghost" onClick={saveUrl}><Check className="w-3.5 h-3.5" /></Button>
              </div>
            ) : job.jobUrl ? (
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={job.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open application page
                </a>
                <button
                  onClick={() => { setUrlDraft(job.jobUrl || ""); setEditingUrl(true); }}
                  className="text-muted-foreground hover:text-primary"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => { setUrlDraft(""); setEditingUrl(true); }}
                className="text-sm text-muted-foreground hover:text-primary italic"
              >
                + add the application link
              </button>
            )}
            {job.appliedAt && (
              <p className="text-xs text-muted-foreground">
                Applied {format(new Date(job.appliedAt), "MMMM d, yyyy")}
              </p>
            )}
          </div>
        </StepCard>
      </div>

      {/* Pass Dialog */}
      {showPass && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-xl shadow-2xl max-w-lg w-full p-6 border border-border">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-serif font-bold text-foreground">
                Pass on this one?
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setShowPass(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Archives the card. Nothing is deleted, and it won't show up on your board or nudges anymore.
              {job.sentBy && " Optionally draft a decline note to send back:"}
            </p>
            {job.sentBy && (
              <Textarea
                value={passMessage}
                onChange={(e) => setPassMessage(e.target.value)}
                placeholder={`Hey ${job.sentBy}, thanks for sending this — not quite the right fit right now.`}
                className="min-h-[100px] mb-6 text-sm"
              />
            )}
            <div className="flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setShowPass(false)}>
                Cancel
              </Button>
              <Button
                onClick={handlePass}
                disabled={passJob.isPending}
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/5"
              >
                <X className="w-4 h-4 mr-2" />
                {passJob.isPending ? "Archiving..." : "Yes, pass on this"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
