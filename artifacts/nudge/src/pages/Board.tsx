import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListJobs,
  useGetBoardStats,
  useUpdateJob,
  useQuickCreateJob,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetSessionQueryKey,
  JobStatus,
  Job,
  JobUpdate,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import {
  Building2,
  ArrowRight,
  MessageSquare,
  Send,
  CircleDot,
  CheckCircle2,
  XCircle,
  Plus,
  X,
  AlertCircle,
  Clock,
} from "lucide-react";
import { JobTrackBadge } from "@/components/JobTrack";

function getFollowUpStatus(followUpDate: string | null | undefined): "overdue" | "soon" | null {
  if (!followUpDate) return null;
  const due = new Date(followUpDate);
  const now = new Date();
  const diffDays = (due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return "overdue";
  if (diffDays <= 2) return "soon";
  return null;
}

const COLUMNS: { id: JobStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "outreach", label: "Outreach" },
  { id: "in_progress", label: "In Progress" },
  { id: "applied", label: "Applied" },
  { id: "following_up", label: "Following Up" },
  { id: "done", label: "Done" },
];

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

const REFERRAL_ICONS: Record<string, React.ReactNode> = {
  requested: <CircleDot className="w-3 h-3" />,
  submitted: <CheckCircle2 className="w-3 h-3" />,
  no_response: <XCircle className="w-3 h-3" />,
};

export default function Board() {
  const queryClient = useQueryClient();
  const { data: jobs = [] } = useListJobs();
  const { data: stats } = useGetBoardStats();
  const updateJob = useUpdateJob();
  const quickCreate = useQuickCreateJob();

  const [showCreate, setShowCreate] = useState(false);
  const [createStatus, setCreateStatus] = useState<JobStatus>("new");
  const [createCompany, setCreateCompany] = useState("");
  const [createRole, setCreateRole] = useState("");

  const handleStatusChange = (jobId: string, newStatus: JobStatus) => {
    queryClient.setQueryData(
      getListJobsQueryKey(),
      (old: Job[] | undefined) => {
        if (!old) return old;
        return old.map((j) =>
          j.id === jobId ? { ...j, status: newStatus } : j
        );
      }
    );

    updateJob.mutate(
      { id: jobId, data: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          queryClient.invalidateQueries({
            queryKey: getGetBoardStatsQueryKey(),
          });
          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
        },
        onError: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
        },
      }
    );
  };

  const handleReferralClick = (job: Job) => {
    const current = job.referralStatus || "requested";
    const next = REFERRAL_CYCLE[current] || "requested";

    updateJob.mutate(
      { id: job.id, data: { referralStatus: next as JobUpdate["referralStatus"] } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
          toast({ title: `Referral: ${REFERRAL_LABELS[next]}` });
        },
      }
    );
  };

  const openCreate = (status: JobStatus) => {
    setCreateStatus(status);
    setCreateCompany("");
    setCreateRole("");
    setShowCreate(true);
  };

  const handleCreate = () => {
    if (!createCompany.trim() || !createRole.trim()) return;
    quickCreate.mutate(
      {
        data: {
          company: createCompany.trim(),
          role: createRole.trim(),
          status: createStatus,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          queryClient.invalidateQueries({
            queryKey: getGetBoardStatsQueryKey(),
          });
          toast({ title: "Card created" });
          setShowCreate(false);
          setCreateCompany("");
          setCreateRole("");
        },
      }
    );
  };

  const jobsByStatus = COLUMNS.reduce(
    (acc, col) => {
      acc[col.id] = jobs.filter((j) => j.status === col.id);
      return acc;
    },
    {} as Record<JobStatus, Job[]>
  );

  return (
    <div className="p-3 sm:p-6 h-[calc(100vh-4rem)] flex flex-col">
      {/* Header with win counters */}
      <div className="mb-4 sm:mb-6 flex items-start sm:items-center justify-between flex-wrap gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-serif font-bold text-foreground">
            Activation Board
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Track your job applications and follow-ups.
          </p>
        </div>

        {/* Win counters */}
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-green-50 border border-green-200">
            <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-green-600" />
            <span className="text-xs sm:text-sm font-semibold text-green-800">
              {stats?.applicationsThisMonth ?? 0} applied
            </span>
            <span className="text-[10px] sm:text-xs text-green-600 hidden sm:inline">this month</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-blue-50 border border-blue-200">
            <MessageSquare className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600" />
            <span className="text-xs sm:text-sm font-semibold text-blue-800">
              {stats?.outreachThisMonth ?? 0} outreach
            </span>
            <span className="text-[10px] sm:text-xs text-blue-600 hidden sm:inline">this month</span>
          </div>
          <div className="text-xs sm:text-sm font-medium text-muted-foreground">
            Total: <span className="text-foreground">{stats?.total ?? jobs.length ?? 0}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-3 sm:gap-6 overflow-x-auto pb-4 flex-1 -mx-3 px-3 sm:mx-0 sm:px-0">
        {COLUMNS.map((col) => (
          <div
            key={col.id}
            className="flex-shrink-0 w-[280px] sm:w-80 flex flex-col bg-muted/30 rounded-xl p-3 sm:p-4 border border-border/50"
          >
            <div className="flex items-center justify-between mb-4 px-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-foreground">{col.label}</h3>
                <Badge variant="secondary" className="bg-background">
                  {jobsByStatus[col.id].length}
                </Badge>
              </div>
              <button
                onClick={() => openCreate(col.id)}
                className="p-1 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                title="Add card"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto flex-1 pr-2">
              {jobsByStatus[col.id].map((job) => {
                const followUpStatus = getFollowUpStatus(job.followUpDate);
                return (
                  <Card
                    key={job.id}
                    className={`shadow-sm transition-colors ${
                      followUpStatus === "overdue"
                        ? "border-red-300 hover:border-red-400"
                        : followUpStatus === "soon"
                        ? "border-amber-300 hover:border-amber-400"
                        : "border-border hover:border-primary/30"
                    }`}
                  >
                    <CardHeader className="p-4 pb-2">
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge
                            variant="outline"
                            className="text-[10px] uppercase bg-primary/5 text-primary border-primary/20"
                          >
                            {job.actionType}
                          </Badge>
                          {job.referralAsk && job.referralStatus && (
                            <button
                              onClick={() => handleReferralClick(job)}
                              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                              title="Click to cycle referral status"
                            >
                              {REFERRAL_ICONS[job.referralStatus]}
                              {REFERRAL_LABELS[job.referralStatus]?.replace(
                                "Referral ",
                                ""
                              )}
                            </button>
                          )}
                          {job.referralAsk && !job.referralStatus && (
                            <button
                              onClick={() => handleReferralClick(job)}
                              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                              title="Click to set referral status"
                            >
                              <CircleDot className="w-3 h-3" />
                              Set status
                            </button>
                          )}
                        </div>
                        <Link
                          href={`/kit/${job.id}`}
                          className="text-muted-foreground hover:text-primary transition-colors"
                        >
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                      <CardTitle className="text-base font-serif leading-tight">
                        {job.role}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center text-sm text-muted-foreground">
                          <Building2 className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                          {job.company}
                        </div>
                        <JobTrackBadge track={job.jobTrack} />
                      </div>
                      {followUpStatus && (
                        <div
                          className={`flex items-center gap-1.5 text-[10px] font-medium mb-3 ${
                            followUpStatus === "overdue"
                              ? "text-red-600"
                              : "text-amber-600"
                          }`}
                        >
                          {followUpStatus === "overdue" ? (
                            <AlertCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {followUpStatus === "overdue"
                            ? "Follow-up overdue"
                            : "Follow up soon"}
                        </div>
                      )}
                      <Select
                        value={job.status}
                        onValueChange={(val) =>
                          handleStatusChange(job.id, val as JobStatus)
                        }
                      >
                        <SelectTrigger className="h-8 text-xs bg-muted/50 border-none">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {COLUMNS.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </CardContent>
                  </Card>
                );
              })}

              {jobsByStatus[col.id].length === 0 && (
                <div className="text-center p-6 border-2 border-dashed border-border/50 rounded-lg text-muted-foreground text-xs">
                  {col.id === "new" ? (
                    <Link href="/" className="text-primary hover:underline font-medium text-sm">
                      + Dump your first job
                    </Link>
                  ) : (
                    "Nothing here yet"
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Quick-create dialog */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-background rounded-xl shadow-2xl max-w-md w-full p-4 sm:p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-bold text-foreground">
                Add card to {COLUMNS.find((c) => c.id === createStatus)?.label}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCreate(false)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">
                  Company
                </label>
                <Input
                  value={createCompany}
                  onChange={(e) => setCreateCompany(e.target.value)}
                  placeholder="e.g. Stripe"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">
                  Role
                </label>
                <Input
                  value={createRole}
                  onChange={(e) => setCreateRole(e.target.value)}
                  placeholder="e.g. Senior Product Designer"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={!createCompany.trim() || !createRole.trim() || quickCreate.isPending}
              >
                {quickCreate.isPending ? "Creating..." : "Create"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
