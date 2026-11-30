import { redirect } from "next/navigation";
import { AudienceGrid } from "@/components/landing/audience-grid";
import { BeforeAfterShowcase } from "@/components/landing/before-after-showcase";
import { CapabilitiesSection } from "@/components/landing/capabilities-section";
import { FaqSection } from "@/components/landing/faq-section";
import { GeoBenchmarks } from "@/components/landing/geo-benchmarks";
import { HeroSection } from "@/components/landing/hero-section";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { PixelDivider } from "@/components/landing/pixel-divider";
import { PricingSection } from "@/components/landing/pricing-section";
import { createSupabaseSsrServerClient } from "@/lib/supabase/ssr";

// If the user is already signed in, skip the marketing page and go straight to /audit.
async function tryGetAuthenticatedDestination(): Promise<string | null> {
  try {
    const ssr = await createSupabaseSsrServerClient();
    if (!ssr) return null;
    const { data, error } = await ssr.auth.getClaims();
    if (!error && data?.claims?.sub) return "/audit";
  } catch {
    // Fall through and render the landing page.
  }
  return null;
}

export default async function HomePage() {
  const dest = await tryGetAuthenticatedDestination();
  if (dest) redirect(dest);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f8f4ee] text-[#1a0e08]">
      <LandingNavbar />

      {/* Exact tasteskill.dev atmospheric horizon gradient + solar glow + film grain */}
      <section className="tasteskill-hero-top flex min-h-screen flex-col justify-between">
        <div className="tasteskill-hero-glow" aria-hidden="true">
          <div className="tasteskill-hero-sun">
            <div className="tasteskill-hero-sun-core" />
          </div>
        </div>

        <HeroSection />
      </section>

      {/* Cream (#F8F4EE) paper + grain transition */}
      <div className="paper-grain-surface">
        <div className="paper-grain-overlay" aria-hidden="true" />
        <GeoBenchmarks />
        <PixelDivider />
      </div>

      <CapabilitiesSection />
      <BeforeAfterShowcase />
      <AudienceGrid />
      <PricingSection />
      <FaqSection />
      <LandingFooter />
    </main>
  );
}
