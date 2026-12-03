"use client";

import {
  RiArrowLeftRightLine,
  RiPlayFill,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { STAGE_PRESETS } from "@/hooks/use-audit-workbench";
import type { AuditScope, SupportedCountry } from "@/lib/geo/types";

interface BoardAuditModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onQueryChange: (val: string) => void;
  auditScope: AuditScope;
  onScopeChange: (scope: AuditScope) => void;
  targetDomain: string;
  onTargetDomainChange: (val: string) => void;
  competitorDomain: string;
  onCompetitorDomainChange: (val: string) => void;
  country: SupportedCountry;
  onCountryChange: (country: SupportedCountry) => void;
  mode: "cached" | "live";
  onModeChange: (mode: "cached" | "live") => void;
  onSwapDomains: () => void;
  onRunAudit: () => void;
  onLoadPreset: (presetId: string) => void;
}

export function BoardAuditModal({
  isOpen,
  onOpenChange,
  query,
  onQueryChange,
  auditScope,
  onScopeChange,
  targetDomain,
  onTargetDomainChange,
  competitorDomain,
  onCompetitorDomainChange,
  country,
  onCountryChange,
  mode,
  onModeChange,
  onSwapDomains,
  onRunAudit,
  onLoadPreset,
}: BoardAuditModalProps) {
  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="lg">
      {({ close }) => (
        <>
          <ModalHeader
            title="New AEO + GEO Audit"
            description="Compare any domain or query across Google Search (AEO Answer Box), AI Overview, AI Mode, and ChatGPT."
          />
          <ModalBody className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                selectedKeys={new Set([auditScope])}
                onSelectionChange={(keys) => {
                  const first = Array.from(keys)[0];
                  if (first) onScopeChange(String(first) as AuditScope);
                }}
                aria-label="Audit scope"
              >
                <SegmentedControlItem id="compare">2 Websites</SegmentedControlItem>
                <SegmentedControlItem id="single">1 Website</SegmentedControlItem>
                <SegmentedControlItem id="query">Query Only</SegmentedControlItem>
              </SegmentedControl>

              <SegmentedControl
                selectedKeys={new Set([mode])}
                onSelectionChange={(keys) => {
                  const first = Array.from(keys)[0];
                  if (first) onModeChange(String(first) === "live" ? "live" : "cached");
                }}
                aria-label="Audit mode"
              >
                <SegmentedControlItem id="cached">Cached (0 cr)</SegmentedControlItem>
                <SegmentedControlItem id="live">Live (~37 cr)</SegmentedControlItem>
              </SegmentedControl>
            </div>

            <Input
              label="Search Query"
              placeholder="e.g. best payment gateway for Indian startups"
              value={query}
              onChange={onQueryChange}
            />

            {auditScope !== "query" && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Input
                    label="Target Website"
                    placeholder="razorpay.com"
                    value={targetDomain}
                    onChange={onTargetDomainChange}
                  />
                </div>
                {auditScope === "compare" && (
                  <>
                    <IconButton
                      aria-label="Swap target and competitor domains"
                      icon={RiArrowLeftRightLine}
                      onClick={onSwapDomains}
                    />
                    <div className="flex-1">
                      <Input
                        label="Competitor Website"
                        placeholder="cashfree.com"
                        value={competitorDomain}
                        onChange={onCompetitorDomainChange}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            <Select
              label="Search Locale"
              selectedKey={country}
              onSelectionChange={(k) =>
                onCountryChange(String(k) as SupportedCountry)
              }
            >
              <SelectItem id="in" textValue="India (IN)">
                India (IN)
              </SelectItem>
              <SelectItem id="us" textValue="United States (US)">
                United States (US)
              </SelectItem>
              <SelectItem id="uk" textValue="United Kingdom (UK)">
                United Kingdom (UK)
              </SelectItem>
            </Select>

            <div className="space-y-1.5 pt-1">
              <div className="text-caption-1-medium text-text-secondary">
                Zero-Credit Demo Presets
              </div>
              <div className="flex flex-wrap gap-2">
                {STAGE_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      onLoadPreset(preset.id);
                      close();
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              variant="primary"
              leadingIcon={RiPlayFill}
              onClick={() => {
                close();
                onRunAudit();
              }}
            >
              {mode === "live" ? "Run Live Audit" : "Run Cached Audit"}
            </Button>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
