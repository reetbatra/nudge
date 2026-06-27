import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { KitProvider } from "@/context/KitContext";
import { Header } from "@/components/layout/Header";

import Dump from "@/pages/Dump";
import Loading from "@/pages/Loading";
import Kit from "@/pages/Kit";
import SharedKit from "@/pages/SharedKit";
import Board from "@/pages/Board";
import Paywall from "@/pages/Paywall";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20 selection:text-primary">
      <Header />
      <main>
        <Switch>
          <Route path="/" component={Dump} />
          <Route path="/loading" component={Loading} />
          <Route path="/kit/:id" component={Kit} />
          <Route path="/share/kit/:id" component={SharedKit} />
          <Route path="/board" component={Board} />
          <Route path="/paywall" component={Paywall} />
          <Route component={NotFound} />
        </Switch>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <KitProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </KitProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
