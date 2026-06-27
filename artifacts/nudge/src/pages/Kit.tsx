import { useGetJob, useUpdateJob, JobStatus } from "@workspace/api-client-react";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Copy, ArrowRight, Briefcase, Mail, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

export default function Kit() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();

  const { data: job, isLoading } = useGetJob(id || "", {
    query: { enabled: !!id }
  });

  const updateJob = useUpdateJob();

  if (isLoading) {
    return <div className="p-24 text-center text-muted-foreground font-medium">Loading kit...</div>;
  }

  if (!job) {
    return <div className="p-24 text-center text-destructive font-medium">Kit not found.</div>;
  }

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `Copied ${type} to clipboard` });
  };

  const handleMoveToBoard = () => {
    if (job.status === "new") {
      updateJob.mutate({ id: job.id, data: { status: "in_progress" as JobStatus } }, {
        onSuccess: () => navigate("/board")
      });
    } else {
      navigate("/board");
    }
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-serif font-bold text-foreground">
              {job.role}
            </h1>
            <Badge variant="secondary" className="uppercase tracking-wider text-xs">
              {job.actionType}
            </Badge>
          </div>
          <div className="text-lg text-muted-foreground flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            {job.company} {job.contactPerson ? ` • Contact: ${job.contactPerson}` : ""}
          </div>
        </div>
        <Button onClick={handleMoveToBoard} size="lg" className="gap-2">
          View on Board <ArrowRight className="w-4 h-4" />
        </Button>
      </div>

      <div className="grid gap-8">
        <Card className="shadow-md border-primary/10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
          <CardHeader className="flex flex-row items-center justify-between pb-4 bg-primary/5">
            <CardTitle className="font-serif text-xl flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" />
              Cold Outreach
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => handleCopy(job.coldOutreach, "Cold Email")}>
              <Copy className="w-4 h-4 mr-2" /> Copy
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed">
              {job.coldOutreach}
            </div>
          </CardContent>
        </Card>

        {job.referralAsk && (
          <Card className="shadow-md border-border relative overflow-hidden">
             <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
            <CardHeader className="flex flex-row items-center justify-between pb-4 bg-muted/50">
              <CardTitle className="font-serif text-xl flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-blue-500" />
                Referral Ask
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => handleCopy(job.referralAsk!, "Referral Ask")}>
                <Copy className="w-4 h-4 mr-2" /> Copy
              </Button>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed">
                {job.referralAsk}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-md border-border relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-purple-500" />
          <CardHeader className="flex flex-row items-center justify-between pb-4 bg-muted/50">
            <CardTitle className="font-serif text-xl flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-purple-500" />
              Resume To-Do
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => handleCopy(job.resumeTodo, "Resume To-Do")}>
              <Copy className="w-4 h-4 mr-2" /> Copy
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="whitespace-pre-wrap font-sans text-foreground/90 leading-relaxed">
              {job.resumeTodo}
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground justify-center p-4">
          <span>Follow up reminder set for:</span>
          <span className="text-foreground">{format(new Date(job.followUpDate), 'MMMM d, yyyy')}</span>
        </div>
      </div>
    </div>
  );
}
