import { Link, useLocation } from "wouter";

export function Header() {
  const [location] = useLocation();

  return (
    <header className="border-b border-border/40 bg-background/95 backdrop-blur sticky top-0 z-50">
      <div className="container mx-auto max-w-5xl flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-serif text-2xl font-bold text-primary italic">Nudge</span>
        </Link>
        <nav className="flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <Link href="/" className={`hover:text-primary transition-colors ${location === '/' ? 'text-foreground' : ''}`}>Dump</Link>
          <Link href="/board" className={`hover:text-primary transition-colors ${location === '/board' ? 'text-foreground' : ''}`}>Board</Link>
          <Link href="/paywall" className={`hover:text-primary transition-colors ${location === '/paywall' ? 'text-foreground' : ''}`}>Subscription</Link>
        </nav>
      </div>
    </header>
  );
}
