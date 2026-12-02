import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navigation from "@/components/Navigation";
import SiteFooter from "@/components/SiteFooter";
import SEO from "@/components/SEO";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Page not found - NullPunkt Solar"
        description="This page does not exist. Return to NullPunkt Solar for solar installation in Calgary."
        path={location.pathname}
        noindex
      />
      <Navigation />
      <section className="pt-40 pb-32">
        <div className="container mx-auto px-6">
          <div className="max-w-3xl mx-auto text-center">
            <p className="text-minimal text-lime mb-4">404</p>
            <h1 className="text-4xl md:text-6xl font-light text-architectural mb-6">
              Page not found.
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed mb-10">
              The page you are looking for does not exist or has moved.
            </p>
            <Link to="/" className="btn-lime">
              Return to home →
            </Link>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
};

export default NotFound;
