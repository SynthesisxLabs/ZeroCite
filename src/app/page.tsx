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
    <main className="min-h-screen overflow-x-hidden bg-white text-[#1a0e08]">
      {/* First-fold Paper & Tactile Grain Surface (tasteskill.dev palette) */}
      <section className="paper-grain-surface flex min-h-screen flex-col justify-between">
        <div className="paper-grain-overlay" aria-hidden="true" />
        <div className="relative z-10">
          <LandingNavbar />
        </div>
        <HeroSection />
        <GeoBenchmarks />
        <PixelDivider />
      </section>

      <CapabilitiesSection />
      <AudienceGrid />
      <PricingSection />
      <FaqSection />
      <CtaSection />
      <LandingFooter />
    </main>
  );
}
