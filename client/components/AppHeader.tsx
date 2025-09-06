import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default function AppHeader() {
  const { pathname } = useLocation();
  const NavLink = ({ to, children }: { to: string; children: React.ReactNode }) => (
    <Link
      to={to}
      className={cn(
        "px-3 py-2 text-sm font-medium rounded-md transition-colors",
        pathname === to
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:text-foreground hover:bg-accent"
      )}
    >
      {children}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-md bg-gradient-to-br from-primary to-brand shadow-inner" />
          <span className="text-lg font-semibold tracking-tight">SuiviProject</span>
          <Badge variant="secondary" className="ml-1 hidden sm:inline-flex">IA intégrée</Badge>
        </Link>
        <nav className="flex items-center gap-1">
          <NavLink to="/">Accueil</NavLink>
          <NavLink to="/parametres">Paramètres</NavLink>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Avatar>
            <AvatarFallback title="yossri mtar">YM</AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
}
