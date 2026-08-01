import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAcknowledgeVisit } from "@workspace/api-client-react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { KitProvider } from "@/context/KitContext";
import { Header } from "@/components/layout/Header";
import { AccessGate } from "@/components/AccessGate";

import Dump from "@/pages/Dump";
import Loading from "@/pages/Loading";
import JobDetail from "@/pages/JobDetail";
import Board from "@/pages/Board";
import Today from "@/pages/Today";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function Router() {
  // Fires once per app load, after the "days since last visit" gap has had
  // a chance to render — advancing it here (rather than as a side effect of
  // the GET /session read every component makes) keeps the acknowledgment
  // from erasing itself before anyone sees it. See session.ts.
  const acknowledgeVisit = useAcknowledgeVisit();
  useEffect(() => {
    acknowledgeVisit.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 selection:text-primary">
      <Header />
      <main>
        <Switch>
          <Route path="/" component={Today} />
          <Route path="/dump" component={Dump} />
          <Route path="/loading" component={Loading} />
          <Route path="/job/:id" component={JobDetail} />
          <Route path="/board" component={Board} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <footer className="border-t border-border/40 py-6 text-center text-xs text-muted-foreground">
        Built with ❤️ by <a href="https://reetbatra.com" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors underline underline-offset-2">Reet</a>
      </footer>
    </div>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AccessGate>
            <KitProvider>
              <Router />
            </KitProvider>
          </AccessGate>
        </TooltipProvider>
        <Toaster />
      </QueryClientProvider>
    </WouterRouter>
  );
}

export default App;
