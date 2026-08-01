import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Home, ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

const NotFound = () => {
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    console.warn("404: route not found ->", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-aurora-warm px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card/80 backdrop-blur p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <Compass className="h-6 w-6" />
        </div>
        <h1 className="font-display text-3xl font-bold">Page not found</h1>
        <p className="text-sm text-muted-foreground break-all">
          We couldn't find <span className="font-mono">{location.pathname}</span>.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
          <Button variant="outline" onClick={() => window.history.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Go back
          </Button>
          <Button asChild>
            <Link to={user ? "/dashboard" : "/"}>
              <Home className="mr-2 h-4 w-4" /> {user ? "My dashboard" : "Home"}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
