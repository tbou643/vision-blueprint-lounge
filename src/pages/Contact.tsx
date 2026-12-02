import Navigation from "@/components/Navigation";
import SiteFooter from "@/components/SiteFooter";
import SEO from "@/components/SEO";
import Contact from "@/components/Contact";
import { localBusinessSchema } from "@/lib/schema";

const ContactPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Free Solar Consultation Calgary - Contact NullPunkt Solar"
        description="Request a free Calgary solar consultation, roof review and individual quote. Tell us about your home or a quote you are comparing; no obligation to buy."
        path="/contact"
        jsonLd={localBusinessSchema}
      />
      <Navigation />
      <div className="pt-24">
        <Contact headingLevel="h1" />
      </div>
      <SiteFooter />
    </div>
  );
};

export default ContactPage;
