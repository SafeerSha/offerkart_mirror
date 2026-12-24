"use client";

import React from "react";
import { RotateCcw } from "lucide-react";
import { Industry } from "@/lib/api/industry";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface PromoShopOption {
  id: string | number;
  name: string;
}

interface PromoToolbarProps {
  industryId: string;
  onIndustryChange: (id: string) => void;
  industries: Industry[];
  selectedShopId: string;
  onShopChange: (id: string) => void;
  shops: PromoShopOption[];
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

const selectContentClass =
  "rounded-xl !bg-white dark:!bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-64 z-[100] text-slate-900 dark:text-slate-100";

const selectItemClass =
  "text-xs cursor-pointer hover:bg-orange-50 dark:hover:bg-slate-800 hover:text-orange-600 focus:bg-orange-50 focus:text-orange-600 dark:focus:bg-slate-800 dark:focus:text-orange-400";

export function PromoToolbar({
  industryId,
  onIndustryChange,
  industries,
  selectedShopId,
  onShopChange,
  shops,
  hasActiveFilters,
  onResetFilters,
}: PromoToolbarProps) {
  return (
    <div className="mb-2.5 sm:mb-3">
      <div className="flex flex-wrap items-center gap-2">
        {/* Industry + Shop Filters */}
        <div className="grid grid-cols-2 lg:flex items-center gap-2 flex-1 lg:flex-initial">
          {/* Industry Dropdown */}
          <div className="bg-card border border-border/80 rounded-xl shadow-2xs h-9 sm:h-10 lg:w-[180px] overflow-hidden focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary transition-all">
            <Select value={industryId} onValueChange={onIndustryChange}>
              <SelectTrigger
                aria-label="Filter by industry"
                className="w-full h-full border-0 bg-transparent rounded-none px-2.5 text-xs font-medium text-foreground focus:ring-0 focus:ring-offset-0 shadow-none hover:bg-muted/40 transition-colors cursor-pointer"
              >
                <SelectValue placeholder="All Industries" />
              </SelectTrigger>
              <SelectContent className={selectContentClass}>
                <SelectItem value="all" className={`font-semibold ${selectItemClass}`}>
                  All Industries
                </SelectItem>
                {industries.map((ind) => (
                  <SelectItem key={ind.id} value={String(ind.id)} className={selectItemClass}>
                    {ind.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Shop Dropdown */}
          <div className="bg-card border border-border/80 rounded-xl shadow-2xs h-9 sm:h-10 lg:w-[190px] overflow-hidden focus-within:ring-2 focus-within:ring-primary/40 focus-within:border-primary transition-all">
            <Select value={selectedShopId} onValueChange={onShopChange}>
              <SelectTrigger
                aria-label="Filter by shop"
                className="w-full h-full border-0 bg-transparent rounded-none px-2.5 text-xs font-medium text-foreground focus:ring-0 focus:ring-offset-0 shadow-none hover:bg-muted/40 transition-colors cursor-pointer"
              >
                <SelectValue placeholder="All Shops" />
              </SelectTrigger>
              <SelectContent className={selectContentClass}>
                <SelectItem value="all" className={`font-semibold ${selectItemClass}`}>
                  All Shops
                </SelectItem>
                {shops.map((shop) => (
                  <SelectItem key={String(shop.id)} value={String(shop.id)} className={selectItemClass}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 h-9 sm:h-10 rounded-xl text-xs font-semibold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset Filters</span>
            <span className="sm:hidden">Reset</span>
          </button>
        )}
      </div>
    </div>
  );
}
