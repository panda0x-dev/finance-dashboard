"use client";

import React, { useMemo } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { useTerminal } from "@/context/TerminalContext";
import {
  CATALOG_BY_ID,
  OVERVIEW_FEATURED_IDS,
} from "@/lib/catalog/default-assets";
import { getFooterSessionLine } from "@/lib/pulse-radar/sessions";
import { SortableAssetCard } from "@/components/dashboard/SortableAssetCard";

export function MainAssetGrid() {
  const {
    t,
    assetsById,
    anomalyByAssetId,
    portfolioByAssetId,
    fxUsdTry,
    nowClock,
    marketFilter,
    sortOption,
    preferences,
    streamHealth,
    setCardOrder,
    setDetailAssetId,
    removeCardFromGrid,
  } = useTerminal();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const isStockTab =
    marketFilter === "NASDAQ" ||
    marketFilter === "SP500" ||
    marketFilter === "BIST";

  const visibleAssets = useMemo(() => {
    const ordered = preferences.cardOrder
      .map((id) => assetsById.get(id))
      .filter((a): a is NonNullable<typeof a> => {
        if (!a) return false;
        if (marketFilter === "ALL") {
          return OVERVIEW_FEATURED_IDS.has(a.id) || !CATALOG_BY_ID.has(a.id);
        }
        return (
          a.market === marketFilter ||
          (a.categories?.includes(marketFilter) ?? false)
        );
      });

    const sortList = (list: typeof ordered) => {
      if (sortOption === "custom") return list;
      const copy = [...list];
      if (sortOption === "mcap_desc") {
        copy.sort(
          (a, b) =>
            (b.marketCapUsd ?? b.volume24h ?? 0) -
            (a.marketCapUsd ?? a.volume24h ?? 0)
        );
      } else if (sortOption === "change_desc") {
        copy.sort((a, b) => b.change24h - a.change24h);
      } else if (sortOption === "change_asc") {
        copy.sort((a, b) => a.change24h - b.change24h);
      } else if (sortOption === "volume_desc") {
        copy.sort((a, b) => b.volume24h - a.volume24h);
      }
      return copy;
    };

    if (isStockTab) {
      const benchmarkIndices = ordered.filter((a) => a.isIndex);
      const equities = ordered.filter((a) => !a.isIndex);
      return [...benchmarkIndices, ...sortList(equities)];
    }

    return sortList(ordered);
  }, [preferences.cardOrder, assetsById, marketFilter, sortOption, isStockTab]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const fullOrder = [...preferences.cardOrder];
    const oldIndex = fullOrder.indexOf(String(active.id));
    const newIndex = fullOrder.indexOf(String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    setCardOrder(arrayMove(fullOrder, oldIndex, newIndex));
  };

  const dragDisabled = sortOption !== "custom";
  const footerSessionLine = getFooterSessionLine(
    marketFilter,
    nowClock,
    preferences.locale
  );

  return (
    <section className="coin-grid-host">
      <DndContext
        id="zen-board-dnd"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={visibleAssets.map((a) => a.id)}
          strategy={rectSortingStrategy}
        >
          <div className="coin-grid" data-cols={preferences.gridColumns}>
            {visibleAssets.map((asset) => (
              <SortableAssetCard
                key={asset.id}
                asset={asset}
                locale={preferences.locale}
                nowClock={nowClock}
                showSparkline={preferences.showSparklines}
                closedLabel={t.marketClosed}
                anomaly={anomalyByAssetId.get(asset.id)}
                holding={portfolioByAssetId.get(asset.id)}
                badgeLabel={
                  isStockTab && asset.isIndex
                    ? preferences.locale === "tr"
                      ? "ENDEKS"
                      : "INDEX"
                    : undefined
                }
                dragDisabled={dragDisabled}
                onInspect={setDetailAssetId}
                onRemove={removeCardFromGrid}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div className="mt-3.5 space-y-1 text-[11.5px] text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="num">
            {visibleAssets.length} {t.assetsCountLabel} ·{" "}
            {streamHealth === "live" ? t.liveViaWs : t.syncedViaSwr} · USD/TRY{" "}
            {fxUsdTry.toFixed(2)}
          </span>
          <span className="hidden sm:inline">
            {dragDisabled ? t.sortLockedHint : t.dragHint}
          </span>
        </div>

        <div className="num text-[11px] text-[var(--text-muted)]">
          {footerSessionLine}
        </div>
      </div>
    </section>
  );
}
