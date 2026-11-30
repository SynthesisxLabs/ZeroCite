import Link from "next/link";
import { GitCompareArrows } from "lucide-react";

export function LandingFooter() {
  return (
    <footer className="border-t border-[#1a0e08]/10 bg-[#f8f4ee] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#5c4a40] sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 text-[#1a0e08]">
          <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
          <span className="font-semibold">ZeroCite</span>
          <span className="text-[#5c4a40]">· MIT License · Team L0QIX</span>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/audit" className="hover:text-[#1a0e08]">
            Workbench
          </Link>
          <a href="#capabilities" className="hover:text-[#1a0e08]">
            Capabilities
          </a>
          <a href="#pricing" className="hover:text-[#1a0e08]">
            Pricing
          </a>
          <a href="#faq" className="hover:text-[#1a0e08]">
            FAQ
          </a>
        </div>
      </div>
    </footer>
  );
}
