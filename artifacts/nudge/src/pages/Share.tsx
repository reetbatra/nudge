import { useParams, useLocation } from "wouter";
import { useGetJob } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Copy, ArrowLeft, Mail, FileText, Users, Briefcase } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function Share() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();

  const { data: job, isLoading } = useGetJob(id || "", {
    query: { queryKey: ["getJob", id || ""], enabled: !!id },
  });

  if (isLoading) {
    return (
      <div className="p-24 text-center text-muted-foreground font-medium">
        Loading...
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

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  const actionLabel: Record<string, string> = {
    apply: "Apply",
    connect: "Connect",
    refer: "Refer",
  };

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <Button
        variant="ghost"
        onClick={() => navigate(`/kit/${job.id}`)}
        className="mb-6 gap-2 text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Kit
      </Button>

      <div className="text-center mb-8">
        <h1 className="text-3xl font-serif font-bold text-foreground mb-2">
          {job.role}
        </h1>
        <div className="text-lg text-muted-foreground flex items-center justify-center gap-2">
          <Briefcase className="w-5 h-5" />
          {job.company}
        </div>
        <Badge
          variant="secondary"
          className="uppercase tracking-wider text-xs bg-primary/10 text-primary border-primary/20 mt-3"
        >
          {actionLabel[job.actionType] ?? job.actionType}
        </Badge>
      </div>

      <div className="grid gap-6">
        <Card className="border-primary/10 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Mail className="w-4 h-4" /> Cold Outreach
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopy(job.coldOutreach)}
              >
                <Copy className="w-3.5 h-3.5 mr-1" /> Copy
              </Button>
            </div>
            <div className="whitespace-pre-wrap text-sm text-foreground/80 leading-relaxed bg-muted/30 rounded-lg p-4">
              {job.coldOutreach}
            </div>
          </CardContent>
        </Card>

        {job.referralAsk && (
          <Card className="border-blue-200 shadow-sm">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-600">
                  <Users className="w-4 h-4" /> Referral Ask
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(job.referralAsk!)}
                >
                  <Copy className="w-3.5 h-3.5 mr-1" /> Copy
                </Button>
              </div>
              <div className="whitespace-pre-wrap text-sm text-foreground/80 leading-relaxed bg-blue-50 rounded-lg p-4">
                {job.referralAsk}
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="border-purple-200 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-purple-600">
                <FileText className="w-4 h-4" /> Resume To-Do
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopy(job.resumeTodo)}
              >
                <Copy className="w-3.5 h-3.5 mr-1" /> Copy
              </Button>
            </div>
            <div className="whitespace-pre-wrap text-sm text-foreground/80 leading-relaxed bg-purple-50 rounded-lg p-4">
              {job.resumeTodo}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-10 text-center">
        <p className="text-sm text-muted-foreground mb-4">
          Generated with <span className="font-serif font-bold text-primary italic">Nudge</span>
        </p>
        <Button onClick={() => navigate("/")} variant="outline" className="gap-2">
          <ArrowLeft className="w-4 h-4" /> Try Nudge yourself
        </Button>
      </div>
    </div>
  );
}
