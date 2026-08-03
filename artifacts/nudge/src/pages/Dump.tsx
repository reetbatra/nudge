import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useQuickCreateJob,
  getGetSessionQueryKey,
  getListJobsQueryKey,
  getGetBoardStatsQueryKey,
  getGetTodaysNudgeQueryKey,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Building2, Link2 } from "lucide-react";

export default function Dump() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const quickCreate = useQuickCreateJob();

  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [jobUrl, setJobUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;

    quickCreate.mutate(
      { data: { company: company.trim(), role: role.trim(), jobUrl: jobUrl.trim() || null } },
      {
        onSuccess: (job) => {
          queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetBoardStatsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTodaysNudgeQueryKey() });
          toast({ title: "Job added", description: "Check your Board to see it." });
          navigate(`/job/${job.id}`);
        },
        onError: () => {
          toast({ title: "Could not add job", description: "Please try again.", variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-12 md:py-24">
      <div className="text-center mb-8 sm:mb-12">
        <div className="mb-2">
          <span className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tighter text-primary">
            Nudge
          </span>
          <span className="text-5xl sm:text-6xl md:text-8xl font-black tracking-tighter text-foreground">
            .
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-serif font-medium text-foreground mb-3 sm:mb-4">
          Add a job to the pipeline.
        </h1>
        <p className="text-sm sm:text-lg text-muted-foreground max-w-xl mx-auto">
          Company, role, and a link if you have one. Then track it through
          referral → resume → apply.
        </p>
      </div>

      <Card className="shadow-lg border-primary/10">
        <CardHeader className="bg-primary/5 pb-6 border-b border-primary/10">
          <CardTitle className="font-serif text-2xl flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-primary" />
            New Job
          </CardTitle>
          <CardDescription>Fill in what you know. You can edit it later.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="company" className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                Company
              </Label>
              <Input
                id="company"
                placeholder="e.g. Dodo Payments"
                className="bg-white"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="role" className="text-sm font-semibold flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-muted-foreground" />
                Role
              </Label>
              <Input
                id="role"
                placeholder="e.g. Developer Relations Engineer"
                className="bg-white"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="jobUrl" className="text-sm font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-muted-foreground" />
                Link to job post (Optional)
              </Label>
              <Input
                id="jobUrl"
                type="url"
                placeholder="https://..."
                className="bg-white"
                value={jobUrl}
                onChange={(e) => setJobUrl(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="w-full h-12 text-lg font-serif italic tracking-wide mt-4"
              disabled={!company.trim() || !role.trim() || quickCreate.isPending}
            >
              {quickCreate.isPending ? "Adding..." : "Add to Pipeline"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
