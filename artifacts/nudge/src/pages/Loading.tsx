import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { getGetSessionQueryKey, getListJobsQueryKey } from "@workspace/api-client-react";
import { useKitContext } from "@/context/KitContext";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export default function Loading() {
  const [, navigate] = useLocation();
  const { inputPayload, setInputPayload } = useKitContext();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [streamedText, setStreamedText] = useState("");

  useEffect(() => {
    if (!inputPayload) {
      navigate("/");
      return;
    }

    let isMounted = true;
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

    const generate = async () => {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}api/jobs/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(inputPayload),
        });

        if (!response.ok) {
          throw new Error("Failed to start generation");
        }

        reader = response.body!.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (isMounted) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") {
                queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey() });
                queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
              } else if (data.startsWith("{")) {
                try {
                  const parsed = JSON.parse(data);
                  if (parsed.chunk) {
                    setStreamedText((prev) => prev + parsed.chunk);
                  }
                  if (parsed.job) {
                    setInputPayload(null);
                    if (isMounted) {
                      navigate(`/kit/${parsed.job.id}`);
                    }
                  }
                } catch (e) {
                  console.error("Error parsing chunk", e);
                }
              }
            }
          }
        }
      } catch (err) {
        console.error(err);
        if (isMounted) {
          toast({ title: "Error generating kit", variant: "destructive" });
          navigate("/");
        }
      }
    };

    generate();

    return () => {
      isMounted = false;
      if (reader) reader.cancel();
    };
  }, [inputPayload, navigate, setInputPayload, toast, queryClient]);

  return (
    <div className="container mx-auto max-w-3xl px-4 py-24 flex flex-col items-center">
      <Loader2 className="w-12 h-12 text-primary animate-spin mb-8" />
      <h2 className="text-3xl font-serif font-bold text-foreground mb-4">
        Brewing your outreach...
      </h2>
      <p className="text-muted-foreground mb-12">
        Hang tight while we analyze the job and draft your personalized kit.
      </p>

      <div className="w-full bg-white border border-border p-6 rounded-lg shadow-sm min-h-[300px] font-mono text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed relative overflow-hidden">
        {streamedText || "Initializing..."}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent pointer-events-none" />
      </div>
    </div>
  );
}
