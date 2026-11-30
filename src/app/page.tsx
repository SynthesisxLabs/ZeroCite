import { AudienceGrid } from "@/components/landing/audience-grid";
import { CapabilitiesSection } from "@/components/landing/capabilities-section";
import { CtaSection } from "@/components/landing/cta-section";
import { FaqSection } from "@/components/landing/faq-section";
import { GeoBenchmarks } from "@/components/landing/geo-benchmarks";
import { HeroSection } from "@/components/landing/hero-section";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { PixelDivider } from "@/components/landing/pixel-divider";
import { PricingSection } from "@/components/landing/pricing-section";

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#f8f4ee] text-[#1a0e08]">
      {/* Exact tasteskill.dev atmospheric horizon gradient + solar glow + film grain */}
      <section className="tasteskill-hero-top flex min-h-screen flex-col justify-between">
        <div className="tasteskill-hero-glow" aria-hidden="true">
          <div className="tasteskill-hero-sun">
            <div className="tasteskill-hero-sun-core" />
          </div>
        </div>

        <div className="relative z-10">
          <LandingNavbar />
        </div>

        <HeroSection />
      </section>

      {/* Cream (#F8F4EE) paper + grain transition into Benchmarks & PixelDivider */}
      <div className="paper-grain-surface">
        <div className="paper-grain-overlay" aria-hidden="true" />
        <GeoBenchmarks />
        <PixelDivider />
      </div>

      <CapabilitiesSection />
      <AudienceGrid />
      <PricingSection />
      <FaqSection />
      <CtaSection />
      <LandingFooter />
    </main>
  );
}
