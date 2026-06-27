import { useState, useEffect, useRef } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import { Copy, Briefcase, Mail, FileText, Users } from "lucide-react";
import { format } from "date-fns";

type SharedJob = {
  id: string;
  company: string;
  role: string;
  actionType: string;
  contactPerson: string | null;
  sentBy: string | null;
  senderContext: string | null;
  coldOutreach: string;
  referralAsk: string | null;
  resumeTodo: string;
  followUpDate: string;
};

function ResumeTodoChecklist({ text }: { text: string }) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);

  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const toggle = (i: number) => setChecked((prev) => ({ ...prev, [i]: !prev[i] }));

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

export default function SharedKit() {
  const { id } = useParams<{ id: string }>();
  const baseUrl = import.meta.env.BASE_URL;

  const { data: job, isLoading, isError } = useQuery<SharedJob>({
    queryKey: ["shared-kit", id],
    queryFn: async () => {
      const res = await fetch(`${baseUrl}api/share/kit/${id}`, {
        credentials: "omit",
      });
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!id,
    retry: false,
  });

  const [displayedOutreach, setDisplayedOutreach] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const animatedJobId = useRef<string | null>(null);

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

  const handleCopy = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${type} copied to clipboard` });
  };

  const actionLabel: Record<string, string> = {
    apply: "Apply",
    connect: "Connect",
    refer: "Refer",
  };

  if (isLoading) {
    return (
      <div className="p-24 text-center text-muted-foreground font-medium">
        Loading kit...
      </div>
    );
  }

  if (isError || !job) {
    return (
      <div className="p-24 text-center">
        <p className="text-destructive font-medium text-lg mb-2">Kit not found</p>
        <p className="text-muted-foreground text-sm">
          This kit may not be shared or the link might be incorrect.
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-3 sm:px-4 py-6 sm:py-10">
      <div className="mb-4 sm:mb-6 flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 sm:px-4 py-2 w-fit">
        <span>👀 Read-only shared view</span>
        <span>·</span>
        <a
          href={baseUrl}
          className="underline underline-offset-2 hover:text-foreground transition-colors"
        >
          Create your own kit →
        </a>
      </div>

      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-10">
        <div>
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h1 className="text-3xl font-serif font-bold text-foreground">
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
            {job.contactPerson ? ` — ${job.contactPerson}` : ""}
          </div>
          {job.sentBy && (
            <p className="text-sm text-muted-foreground mt-1">
              Forwarded by{" "}
              <span className="font-medium text-foreground">{job.sentBy}</span>
              {job.senderContext ? ` — "${job.senderContext}"` : ""}
            </p>
          )}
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCopy(job.resumeTodo, "Resume to-do")}
            >
              <Copy className="w-4 h-4 mr-2" /> Copy
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <ResumeTodoChecklist text={job.resumeTodo} />
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground justify-center py-4">
          <span>Follow-up reminder:</span>
          <span className="text-foreground font-semibold">
            {format(new Date(job.followUpDate), "MMMM d, yyyy")}
          </span>
        </div>
      </div>
    </div>
  );
}
