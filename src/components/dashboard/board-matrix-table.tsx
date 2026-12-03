"use client";

import { useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { DomainMatrixRow } from "@/lib/geo/types";

const STATUS_CHIP_COLORS: Record<DomainMatrixRow["statusTag"], ChipColor> = {
  PARADOX: "rose",
  AI_WINNER_UNDERDOG: "lime",
  FORUM_HIJACKER: "orange",
  BALANCED: "blue",
  ORGANIC_ONLY: "neutral",
};

export function BoardMatrixTable({
  rows,
  targetDomain,
}: {
  rows: DomainMatrixRow[];
  targetDomain?: string;
}) {
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.domain.toLowerCase().includes(q) ||
        r.statusTag.toLowerCase().includes(q),
    );
  }, [rows, query]);

  const columns = useMemo<ColumnDef<DomainMatrixRow>[]>(
    () => [
      {
        accessorKey: "domain",
        header: "Domain",
        cell: ({ row }) => {
          const isTarget =
            targetDomain &&
            row.original.domain.toLowerCase() === targetDomain.toLowerCase();
          return (
            <div className="flex items-center gap-2 font-mono text-body-medium text-text-primary">
              <span className="truncate">{row.original.domain}</span>
              {isTarget && (
                <Chip variant="caption" color="purple">
                  Target
                </Chip>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "organicRank",
        header: "Google Rank",
        cell: ({ row }) => (
          <span className="font-mono text-body-regular text-text-secondary tabular-nums">
            {row.original.organicRank ? `#${row.original.organicRank}` : "—"}
          </span>
        ),
      },
      {
        accessorKey: "aiOverviewCited",
        header: "AI Overview",
        cell: ({ row }) => (
          <Chip
            variant="caption"
            color={row.original.aiOverviewCited ? "lime" : "neutral"}
          >
            {row.original.aiOverviewCited ? "Cited" : "No"}
          </Chip>
        ),
      },
      {
        accessorKey: "aiModeCited",
        header: "AI Mode",
        cell: ({ row }) => (
          <Chip
            variant="caption"
            color={row.original.aiModeCited ? "lime" : "neutral"}
          >
            {row.original.aiModeCited ? "Cited" : "No"}
          </Chip>
        ),
      },
      {
        accessorKey: "chatGptMentioned",
        header: "ChatGPT",
        cell: ({ row }) => (
          <Chip
            variant="caption"
            color={row.original.chatGptMentioned ? "lime" : "neutral"}
          >
            {row.original.chatGptMentioned
              ? row.original.chatGptMatchType === "url"
                ? "URL"
                : "Brand"
              : "No"}
          </Chip>
        ),
      },
      {
        accessorKey: "pawcShare",
        header: "PAWC %",
        cell: ({ row }) => (
          <span className="font-mono text-body-regular text-text-primary tabular-nums">
            {row.original.pawcShare !== undefined
              ? `${Math.round(row.original.pawcShare)}%`
              : "—"}
          </span>
        ),
      },
      {
        accessorKey: "statusTag",
        header: "Status",
        cell: ({ row }) => (
          <Chip
            variant="caption"
            color={STATUS_CHIP_COLORS[row.original.statusTag] ?? "neutral"}
          >
            {row.original.statusTag.replace(/_/g, " ")}
          </Chip>
        ),
      },
    ],
    [targetDomain],
  );

  const table = useReactTable({
    data: filteredRows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const headers = table.getFlatHeaders();

  return (
    <div className="rounded-xl border border-border-primary-default bg-background-primary-default p-4 shadow-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-body-medium font-semibold text-text-primary">
            BoardUI Citation Matrix
          </h3>
          <p className="text-caption-1-regular text-text-secondary">
            {filteredRows.length} domain(s) across Google Organic, AIO, AI Mode, and ChatGPT
          </p>
        </div>
        <SearchField
          aria-label="Filter matrix domains"
          placeholder="Filter domain or tag..."
          value={query}
          onChange={setQuery}
          className="w-56"
        />
      </div>

      <Table aria-label="Citation Matrix" size="sm" selectionMode="none">
        <TableHeader>
          {headers.map((header) => (
            <TableColumn
              key={header.id}
              id={header.id}
              isRowHeader={header.column.id === "domain"}
            >
              {flexRender(header.column.columnDef.header, header.getContext())}
            </TableColumn>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} id={row.original.domain}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
