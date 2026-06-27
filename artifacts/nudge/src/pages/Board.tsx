import { useQueryClient } from "@tanstack/react-query";
import {
  useListJobs,
  useGetBoardStats,
  useUpdateJob,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  JobStatus,
  Job,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2, ArrowRight } from "lucide-react";

const COLUMNS: { id: JobStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "in_progress", label: "In Progress" },
  { id: "applied", label: "Applied" },
  { id: "following_up", label: "Following Up" },
  { id: "done", label: "Done" },
];

export default function Board() {
  const queryClient = useQueryClient();
  const { data: jobs = [] } = useListJobs();
  const { data: stats } = useGetBoardStats();
  const updateJob = useUpdateJob();

  const handleStatusChange = (jobId: string, newStatus: JobStatus) => {
    queryClient.setQueryData(getListJobsQueryKey(), (old: Job[] | undefined) => {
      if (!old) return old;
      return old.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j));
    });

    updateJob.mutate(
      { id: jobId, data: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetBoardStatsQueryKey() });
        },
        onError: () => {
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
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
    <div className="p-6 h-[calc(100vh-4rem)] flex flex-col">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Activation Board</h1>
          <p className="text-muted-foreground mt-1">Track your job applications and follow-ups.</p>
        </div>
        <div className="text-sm font-medium text-muted-foreground">
          Total tracked: <span className="text-foreground">{stats?.total || jobs.length || 0}</span>
        </div>
      </div>

      <div className="flex gap-6 overflow-x-auto pb-4 flex-1">
        {COLUMNS.map((col) => (
          <div
            key={col.id}
            className="flex-shrink-0 w-80 flex flex-col bg-muted/30 rounded-xl p-4 border border-border/50"
          >
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="font-semibold text-foreground">{col.label}</h3>
              <Badge variant="secondary" className="bg-background">
                {jobsByStatus[col.id].length}
              </Badge>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto flex-1 pr-2">
              {jobsByStatus[col.id].map((job) => (
                <Card
                  key={job.id}
                  className="shadow-sm border-border hover:border-primary/30 transition-colors"
                >
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase bg-primary/5 text-primary border-primary/20"
                      >
                        {job.actionType}
                      </Badge>
                      <Link
                        href={`/kit/${job.id}`}
                        className="text-muted-foreground hover:text-primary transition-colors"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                    <CardTitle className="text-base font-serif leading-tight">{job.role}</CardTitle>
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <div className="flex items-center text-sm text-muted-foreground mb-4">
                      <Building2 className="w-3.5 h-3.5 mr-1.5" />
                      {job.company}
                    </div>
                    <Select
                      value={job.status}
                      onValueChange={(val) => handleStatusChange(job.id, val as JobStatus)}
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
              ))}

              {jobsByStatus[col.id].length === 0 && (
                <div className="text-center p-6 border-2 border-dashed border-border/50 rounded-lg text-muted-foreground text-sm">
                  Empty
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
