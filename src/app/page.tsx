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

export const dynamic = "force-dynamic";

async function checkIsAuthenticated(): Promise<boolean> {
  try {
    const ssr = await createSupabaseSsrServerClient();
    if (!ssr) return false;
    const { data, error } = await ssr.auth.getClaims();
    return Boolean(!error && data?.claims?.sub);
  } catch {
    return false;
  }
}

export default async function HomePage() {
  const authenticated = await checkIsAuthenticated();

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f8f4ee] text-[#1a0e08]">
      <LandingNavbar authenticated={authenticated} />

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
