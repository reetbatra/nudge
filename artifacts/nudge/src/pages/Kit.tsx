import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetJob, useUpdateJob, usePassJob, getGetJobQueryKey, getListJobsQueryKey, JobUpdate } from "@workspace/api-client-react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Copy, ArrowRight, Briefcase, FileText, Users, CheckCheck, Pencil, Check, Share2, Clock, Mail, X, CircleDot, CheckCircle2, XCircle } from "lucide-react";
import { format } from "date-fns";

const REFERRAL_CYCLE: Record<string, string> = {
  requested: "submitted",
  submitted: "no_response",
  no_response: "requested",
};

const REFERRAL_LABELS: Record<string, string> = {
  requested: "Referral Requested",
  submitted: "Referral Submitted",
  no_response: "No Response",
};

function ResumeTodoChecklist({
  text,
  onChange,
}: {
  text: string;
  onChange?: (updatedText: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(text);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);

  const toggle = (i: number) =>
    setChecked((prev) => ({ ...prev, [i]: !prev[i] }));

  const handleSave = () => {
    setIsEditing(false);
    onChange?.(editText);
  };

  if (isEditing) {
    return (
      <div className="space-y-3">
        <Textarea
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          className="min-h-[140px] text-sm font-mono leading-relaxed bg-white"
          autoFocus
        />
        <div className="flex gap-2">
          <Button size="sm" variant="default" onClick={handleSave} className="gap-1">
            <Check className="w-3.5 h-3.5" /> Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => { setIsEditing(false); setEditText(text); }}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {lines.map((line, i) => (
        <li key={i} className="flex items-start gap-3">
          <Checkbox
            id={`todo-${i}`}
            checked={!!checked[i]}
            onCheckedChange={() => toggle(i)}
            className="mt-0.5 border-primary/40 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
          />
          <label
            htmlFor={`todo-${i}`}
            className={`text-sm leading-relaxed cursor-pointer transition-colors ${
              checked[i] ? "line-through text-muted-foreground" : "text-foreground/90"
            }`}
          >
            {line}
          </label>
        </li>
      ))}
    </ul>
  );
}

export default function Kit() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: job, isLoading } = useGetJob(id || "", {
    query: { queryKey: getGetJobQueryKey(id || ""), enabled: !!id },
  });

  const updateJob = useUpdateJob();

  const [displayedOutreach, setDisplayedOutreach] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isEditingTodo, setIsEditingTodo] = useState(false);
  const [todoEditText, setTodoEditText] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [passMessage, setPassMessage] = useState("");
  const animatedJobId = useRef<string | null>(null);

  useEffect(() => {
    if (job?.resumeTodo) {
      setTodoEditText(job.resumeTodo);
    }
  }, [job?.resumeTodo]);

  useEffect(() => {
    if (!job?.coldOutreach || animatedJobId.current === job.id) return;
    animatedJobId.current = job.id;
    setIsTyping(true);
    setDisplayedOutreach("");

    let i = 0;
    const text = job.coldOutreach;
    const CHAR_DELAY = 8;

    const timer = setInterval(() => {
      i++;
      setDisplayedOutreach(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(timer);
        setIsTyping(false);
      }
    }, CHAR_DELAY);

    return () => clearInterval(timer);
  }, [job?.id, job?.coldOutreach]);

  if (isLoading) {
    return (
      <div className="p-24 text-center text-muted-foreground font-medium">
        Loading kit...
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-24 text-center text-destructive font-medium">
        Kit not found.
      </div>
    );
  }

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${type} copied to clipboard` });
  };

  const handleShare = () => {
    updateJob.mutate(
      { id: job.id, data: { isPublic: true } },
      {
        onSuccess: () => {
          const base = import.meta.env.BASE_URL.replace(/\/$/, "");
          const shareUrl = `${window.location.origin}${base}/share/kit/${job.id}`;
          navigator.clipboard.writeText(shareUrl);
          toast({ title: "Share link copied!", description: "Anyone with the link can view this kit." });
        },
      }
    );
  };

  const handleMarkApplied = () => {
    updateJob.mutate(
      { id: job.id, data: { status: "applied" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Marked as Applied" });
          navigate("/board");
        },
      }
    );
  };

  const handleSaveForLater = () => {
    updateJob.mutate(
      { id: job.id, data: { status: "in_progress" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Saved for later" });
          navigate("/board");
        },
      }
    );
  };

  const handleTodoUpdate = (updatedText: string) => {
    updateJob.mutate(
      { id: job.id, data: { resumeTodo: updatedText } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
          toast({ title: "Resume to-do updated" });
        },
      }
    );
    setIsEditingTodo(false);
  };

  const passJob = usePassJob();

  const handlePass = () => {
    const friendName = job.sentBy || "there";
    const defaultMessage =
      passMessage ||
      `Hey ${friendName}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`;

    passJob.mutate(
      { id: job.id, data: { sentBy: friendName, message: defaultMessage } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Passed on this one", description: "Card archived. No guilt needed." });
          navigate("/board");
        },
      }
    );
  };

  const handleReferralClick = () => {
    const current = job.referralStatus || "requested";
    const next = REFERRAL_CYCLE[current] || "requested";
    updateJob.mutate(
      { id: job.id, data: { referralStatus: next as JobUpdate["referralStatus"] } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetJobQueryKey(job.id) });
          toast({ title: `Referral: ${REFERRAL_LABELS[next]}` });
        },
      }
    );
  };

  const actionLabel: Record<string, string> = {
    apply: "Apply",
    connect: "Connect",
    refer: "Refer",
  };

  return (
    <div className="container mx-auto max-w-4xl px-3 sm:px-4 py-6 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6 mb-6 sm:mb-10">
        <div>
          <div className="flex items-center gap-2 sm:gap-3 mb-2 flex-wrap">
            <h1 className="text-xl sm:text-3xl font-serif font-bold text-foreground">
              {job.role}
            </h1>
            <Badge
              variant="secondary"
              className="uppercase tracking-wider text-xs bg-primary/10 text-primary border-primary/20"
            >
              {actionLabel[job.actionType] ?? job.actionType}
            </Badge>
          </div>
          <div className="text-lg text-muted-foreground flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            {job.company}
            {job.contactPerson ? ` . ${job.contactPerson}` : ""}
          </div>
          {job.sentBy && (
            <p className="text-sm text-muted-foreground mt-1">
              Forwarded by <span className="font-medium text-foreground">{job.sentBy}</span>
              {job.senderContext ? ` said "${job.senderContext}"` : ""}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 shrink-0 w-full md:w-auto">
          <Button
            onClick={handleMarkApplied}
            disabled={updateJob.isPending || job.status === "applied"}
            className="gap-2 w-full sm:w-auto"
          >
            <CheckCheck className="w-4 h-4" />
            Mark as Applied
          </Button>
          <Button
            variant="outline"
            onClick={handleSaveForLater}
            disabled={updateJob.isPending}
            className="gap-2 w-full sm:w-auto"
          >
            <ArrowRight className="w-4 h-4" />
            Save for Later
          </Button>
          <Button
            variant="outline"
            onClick={handleShare}
            disabled={updateJob.isPending}
            className="gap-2 w-full sm:w-auto"
          >
            <Share2 className="w-4 h-4" />
            {job.isPublic ? "Copy Share Link" : "Share Kit"}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const friendName = job.sentBy || "there";
              setPassMessage(
                `Hey ${friendName}, thanks so much for sending this my way! I took a close look and while it's a solid opportunity, it's not quite the right fit for what I'm targeting right now. Really appreciate you keeping me in mind — means a lot!`
              );
              setShowPass(true);
            }}
            disabled={passJob.isPending || job.isArchived}
            className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/5 w-full sm:w-auto"
          >
            <X className="w-4 h-4" />
            Not for Me
          </Button>
        </div>
      </div>

      <div className="grid gap-8">
        <Card className="shadow-md border-primary/10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
          <CardHeader className="flex flex-row items-center justify-between pb-4 bg-primary/5">
            <CardTitle className="font-serif text-xl flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              Cold Outreach
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(job.coldOutreach, "Cold outreach email")}
            >
              <Copy className="w-4 h-4 mr-2" /> Copy
            </Button>
          </CardHeader>
          <CardContent className="pt-6 relative">
            <div className="whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed text-sm min-h-[120px]">
              {displayedOutreach || job.coldOutreach}
              {isTyping && (
                <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-pulse" />
              )}
            </div>
          </CardContent>
        </Card>

        {job.referralAsk && (
          <Card className="shadow-md border-border relative overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
            <CardHeader className="flex flex-row items-center justify-between pb-4 bg-muted/50">
              <CardTitle className="font-serif text-xl flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-500" />
                Referral Ask
                {job.referralStatus && (
                  <button
                    onClick={handleReferralClick}
                    className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                    title="Click to cycle status"
                  >
                    {REFERRAL_LABELS[job.referralStatus]}
                  </button>
                )}
                {!job.referralStatus && (
                  <button
                    onClick={handleReferralClick}
                    className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                    title="Click to set status"
                  >
                    Set status
                  </button>
                )}
              </CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopy(job.referralAsk!, "Referral ask")}
              >
                <Copy className="w-4 h-4 mr-2" /> Copy
              </Button>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed text-sm">
                {job.referralAsk}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-md border-border relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-purple-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-4 bg-muted/50">
            <CardTitle className="font-serif text-xl flex items-center gap-2">
              <FileText className="w-5 h-5 text-purple-500" />
              Resume To-Do
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(job.resumeTodo, "Resume to-do")}
              >
                <Copy className="w-4 h-4 mr-1" /> Copy
              </Button>
              {!isEditingTodo && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditingTodo(true)}
                >
                  <Pencil className="w-4 h-4 mr-1" /> Edit
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            {isEditingTodo ? (
              <div className="space-y-3">
                <Textarea
                  value={todoEditText}
                  onChange={(e) => setTodoEditText(e.target.value)}
                  className="min-h-[140px] text-sm font-mono leading-relaxed bg-white"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => handleTodoUpdate(todoEditText)}
                    className="gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Save
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setIsEditingTodo(false);
                      setTodoEditText(job.resumeTodo);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <ResumeTodoChecklist text={job.resumeTodo} onChange={handleTodoUpdate} />
            )}
          </CardContent>
        </Card>

        <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground justify-center py-4">
          <Clock className="w-4 h-4" />
          <span>Follow-up reminder:</span>
          <span className="text-foreground font-semibold">
            {format(new Date(job.followUpDate), "MMMM d, yyyy")}
          </span>
        </div>
      </div>

      {/* Pass Dialog */}
      {showPass && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-background rounded-xl shadow-2xl max-w-lg w-full p-6 border border-border">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-serif font-bold text-foreground">
                Pass on this one?
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPass(false)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              That's okay! Here is a draft decline message you can customize before sending to {job.sentBy || "your friend"}:
            </p>
            <Textarea
              value={passMessage}
              onChange={(e) => setPassMessage(e.target.value)}
              className="min-h-[120px] mb-6 text-sm"
            />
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
