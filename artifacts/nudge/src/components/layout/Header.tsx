import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  useUser,
  useClerk,
} from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, LogIn, LogOut, User } from "lucide-react";

export function Header() {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isSignedIn } = useUser();
  const { signOut } = useClerk();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  const navItems = [
    { href: "/", label: "Dump" },
    { href: "/today", label: "Today" },
    { href: "/board", label: "Board" },
    { href: "/paywall", label: "Subscription" },
  ];

  return (
    <header className="border-b border-border/40 bg-background/95 backdrop-blur sticky top-0 z-50">
      <div className="container mx-auto max-w-5xl flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="font-serif text-2xl font-bold text-primary italic">
            Nudge
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`hover:text-primary transition-colors ${
                location === item.href ? "text-foreground" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}

          {isSignedIn ? (
            <div className="flex items-center gap-3 ml-2">
              <span className="flex items-center gap-1.5 text-sm text-foreground">
                <User className="w-4 h-4 text-muted-foreground" />
                {user?.firstName || user?.emailAddresses?.[0]?.emailAddress || "Account"}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-primary gap-1.5"
                onClick={() =>
                  signOut({ redirectUrl: basePath || "/" })
                }
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </Button>
            </div>
          ) : (
            <Link href="/sign-in">
              <Button
                size="sm"
                className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
              >
                <LogIn className="w-4 h-4" />
                Sign in
              </Button>
            </Link>
          )}
        </nav>

        {/* Mobile hamburger */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon">
              <Menu className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-64">
            <div className="flex flex-col gap-4 mt-8">
              <span className="font-serif text-xl font-bold text-primary italic mb-4">
                Nudge
              </span>
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`text-lg font-medium transition-colors ${
                    location === item.href
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              ))}

              <div className="border-t border-border/40 pt-4 mt-2">
                {isSignedIn ? (
                  <div className="flex flex-col gap-3">
                    <span className="flex items-center gap-2 text-sm text-foreground">
                      <User className="w-4 h-4 text-muted-foreground" />
                      {user?.firstName ||
                        user?.emailAddresses?.[0]?.emailAddress ||
                        "Account"}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start text-muted-foreground hover:text-primary gap-2"
                      onClick={() => {
                        setMobileOpen(false);
                        signOut({ redirectUrl: basePath || "/" });
                      }}
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </Button>
                  </div>
                ) : (
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                  >
                    <Button
                      size="sm"
                      className="w-full bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign in
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
