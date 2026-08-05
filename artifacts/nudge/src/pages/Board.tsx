import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListJobs,
  useGetBoardStats,
  useUpdateJob,
  useQuickCreateJob,
  useArchiveSearch,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetSessionQueryKey,
  getGetTodaysNudgeQueryKey,
  JobStatus,
  Job,
} from "@workspace/api-client-react";
import { useLocation } from "wouter";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import {
  BriefcaseBusiness,
  Send,
  Plus,
  X,
  AlertCircle,
  Clock,
  Archive,
  CheckCircle2,
  Circle,
  GripVertical,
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

// "passed" jobs are archived (isArchived: true) and GET /jobs only returns
// non-archived jobs — same convention as archive-search. There's no "Passed"
// column here because a passed job never comes back from that endpoint to
// populate one; it just leaves the board, as intended. "Rejected" is
// different: it stays visible (not archived) since the user wants to see it.
const COLUMNS: { id: JobStatus; label: string }[] = [
  { id: "new", label: "To Apply" },
  { id: "in_progress", label: "In Progress" },
  { id: "applied", label: "Applied" },
  { id: "rejected", label: "Rejected" },
];

function StepDot({ done, label }: { done: boolean; label: string }) {
  return (
    <span
      title={label}
      className={`inline-flex items-center gap-0.5 text-[10px] ${done ? "text-primary" : "text-muted-foreground/40"}`}
    >
      {done ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
    </span>
  );
}

function JobCardContent({ job }: { job: Job }) {
  const followUpStatus = job.appliedAt ? getFollowUpStatus(job.followUpDate) : null;
  return (
    <>
      <CardHeader className="p-4 pb-2">
        <div className="flex justify-between items-start gap-2 mb-2">
          <div className="flex items-center gap-2">
            <StepDot done={job.referralDone} label="Referral" />
            <StepDot done={job.resumeDone} label="Resume" />
            <StepDot done={job.appliedAt != null} label="Applied" />
          </div>
          <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
        </div>
        <CardTitle className="text-base font-serif leading-tight">{job.company}</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center text-sm text-muted-foreground">
            <BriefcaseBusiness className="w-3.5 h-3.5 mr-1.5 shrink-0" />
            {job.role}
          </div>
          <JobTrackBadge track={job.jobTrack} />
        </div>
        {followUpStatus && (
          <div
            className={`flex items-center gap-1.5 text-[10px] font-medium ${
              followUpStatus === "overdue" ? "text-red-600" : "text-amber-600"
            }`}
          >
            {followUpStatus === "overdue" ? <AlertCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {followUpStatus === "overdue" ? "Follow-up overdue" : "Follow up soon"}
          </div>
        )}
      </CardContent>
    </>
  );
}

function DraggableJobCard({ job }: { job: Job }) {
  const [, navigate] = useLocation();
  const followUpStatus = job.appliedAt ? getFollowUpStatus(job.followUpDate) : null;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: job.id,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => navigate(`/job/${job.id}`)}
      style={{ transform: transform ? CSS.Translate.toString(transform) : undefined }}
      className={isDragging ? "opacity-30" : ""}
    >
      <Card
        className={`shadow-sm transition-colors cursor-pointer touch-none select-none ${
          followUpStatus === "overdue"
            ? "border-red-300 hover:border-red-400"
            : followUpStatus === "soon"
            ? "border-amber-300 hover:border-amber-400"
            : "border-border hover:border-primary/30"
        }`}
      >
        <JobCardContent job={job} />
      </Card>
    </div>
  );
}

function DroppableColumn({
  col,
  count,
  children,
}: {
  col: { id: JobStatus; label: string };
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });

  return (
    <div
      ref={setNodeRef}
      className={`flex-shrink-0 w-[280px] sm:w-80 flex flex-col rounded-xl p-3 sm:p-4 border transition-colors ${
        isOver ? "bg-primary/5 border-primary/40" : "bg-muted/30 border-border/50"
      }`}
    >
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">{col.label}</h3>
          <Badge variant="secondary" className="bg-background">
            {count}
          </Badge>
        </div>
      </div>
      <div className="flex flex-col gap-4 overflow-y-auto flex-1 pr-2 min-h-[80px]">{children}</div>
    </div>
  );
}

export default function Board() {
  const queryClient = useQueryClient();
  const { data: jobs = [] } = useListJobs();
  const { data: stats } = useGetBoardStats();
  const updateJob = useUpdateJob();
  const quickCreate = useQuickCreateJob();
  const archiveSearch = useArchiveSearch();

  const [showCreate, setShowCreate] = useState(false);
  const [createCompany, setCreateCompany] = useState("");
  const [createRole, setCreateRole] = useState("");
  const [activeJob, setActiveJob] = useState<Job | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } })
  );

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetBoardStatsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetTodaysNudgeQueryKey() });
  };

  const openCreate = () => {
    setCreateCompany("");
    setCreateRole("");
    setShowCreate(true);
  };

  const handleCreate = () => {
    if (!createCompany.trim() || !createRole.trim()) return;
    quickCreate.mutate(
      { data: { company: createCompany.trim(), role: createRole.trim() } },
      {
        onSuccess: () => {
          invalidateAll();
          toast({ title: "Job added" });
          setShowCreate(false);
          setCreateCompany("");
          setCreateRole("");
        },
      }
    );
  };

  const handleArchiveSearch = () => {
    archiveSearch.mutate(undefined, {
      onSuccess: (data) => {
        invalidateAll();
        toast({
          title: "Search archived",
          description:
            data.archivedCount > 0
              ? `${data.archivedCount} job${data.archivedCount === 1 ? "" : "s"} archived — nothing deleted, board's clear for what's next.`
              : "Board's already clear.",
        });
      },
      onError: () => {
        toast({ title: "Couldn't archive search", variant: "destructive" });
      },
    });
  };

  const handleDragStart = (event: DragStartEvent) => {
    const job = jobs.find((j) => j.id === event.active.id);
    setActiveJob(job ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveJob(null);
    const { active, over } = event;
    if (!over) return;

    const jobId = String(active.id);
    const newStatus = over.id as JobStatus;
    const job = jobs.find((j) => j.id === jobId);
    if (!job || job.status === newStatus) return;

    // Optimistic update — the card should snap into the new column immediately,
    // not wait on a round trip, or dragging feels laggy and un-Trello-like.
    queryClient.setQueryData(getListJobsQueryKey(), (old: Job[] | undefined) =>
      old?.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
    );

    updateJob.mutate(
      { id: jobId, data: { status: newStatus } },
      {
        onSuccess: () => {
          invalidateAll();
          toast({ title: `Moved to ${COLUMNS.find((c) => c.id === newStatus)?.label ?? newStatus}` });
        },
        onError: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          toast({ title: "Couldn't move card", variant: "destructive" });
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
            Pipeline
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Drag a card to move it through the pipeline.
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
          <div className="text-xs sm:text-sm font-medium text-muted-foreground">
            Total: <span className="text-foreground">{stats?.total ?? jobs.length ?? 0}</span>
          </div>

          <Button onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            Add job
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <Archive className="w-3.5 h-3.5" />
                Archive search
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Archive this search?</AlertDialogTitle>
                <AlertDialogDescription>
                  Clears every active card off the board so you can start a fresh search.
                  Nothing is deleted — archived jobs stay in the database, and your momentum
                  points carry over untouched.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleArchiveSearch}>
                  Archive search
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 sm:gap-6 overflow-x-auto pb-4 flex-1 -mx-3 px-3 sm:mx-0 sm:px-0">
          {COLUMNS.map((col) => (
            <DroppableColumn key={col.id} col={col} count={jobsByStatus[col.id].length}>
              {jobsByStatus[col.id].map((job) => (
                <DraggableJobCard key={job.id} job={job} />
              ))}

              {jobsByStatus[col.id].length === 0 && (
                <div className="text-center p-6 border-2 border-dashed border-border/50 rounded-lg text-muted-foreground text-xs">
                  {col.id === "new" ? (
                    <Link href="/dump" className="text-primary hover:underline font-medium text-sm">
                      + Add your first job
                    </Link>
                  ) : (
                    "Nothing here yet"
                  )}
                </div>
              )}
            </DroppableColumn>
          ))}
        </div>

        <DragOverlay>
          {activeJob && (
            <Card className="shadow-lg border-primary/40 w-[260px] sm:w-72 rotate-2">
              <JobCardContent job={activeJob} />
            </Card>
          )}
        </DragOverlay>
      </DndContext>

      {/* Quick-create dialog */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-background rounded-xl shadow-2xl max-w-md w-full p-4 sm:p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-bold text-foreground">
                Add job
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
              <p className="text-xs text-muted-foreground">
                Prefer pasting a link instead? Use{" "}
                <Link href="/dump" className="text-primary hover:underline">
                  Add a Job
                </Link>{" "}
                and we'll fill this in for you.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreate}
                disabled={!createCompany.trim() || !createRole.trim() || quickCreate.isPending}
              >
                {quickCreate.isPending ? "Adding..." : "Add"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
