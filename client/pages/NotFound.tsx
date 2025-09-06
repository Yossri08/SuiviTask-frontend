import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname,
    );
  }, [location.pathname]);

  return (
    <div className="container mx-auto max-w-3xl py-24">
      <div className="text-center rounded-xl border bg-card p-10 shadow-sm">
        <h1 className="text-5xl font-extrabold mb-4">404</h1>
        <p className="text-lg text-muted-foreground mb-6">Oups ! Page introuvable.</p>
        <a href="/" className="text-primary underline-offset-4 hover:underline">
          Retour à l'accueil
        </a>
      </div>
    </div>
  );
};

export default NotFound;
