import React from "react";
import { Tag } from "@/lib/icons";
import { cn } from "@/lib/utils";

interface PageLoaderProps {
    label?: string;
    sublabel?: string;
    fullScreen?: boolean;
    className?: string;
}

export function PageLoader({
    label = "Loading...",
    sublabel,
    fullScreen = true,
    className,
}: PageLoaderProps) {
    const cleanLabel = label.replace(/\.{3}$/, "");

    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className={cn(
                "w-full flex flex-col items-center justify-center gap-4 px-4 select-none",
                fullScreen ? "min-h-[100dvh]" : "py-16",
                className
            )}
        >
            <div className="relative flex items-center justify-center">
                {/* Soft ambient glow */}
                <div className="absolute inset-0 rounded-full bg-orange-500/15 blur-xl scale-150 animate-pulse pointer-events-none" />

                {/* Outer spinning ring */}
                <div className="w-14 h-14 rounded-full border-[3px] border-orange-500/15 border-t-orange-500 animate-spin" />

                {/* Inner branded badge */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-md shadow-orange-500/25 flex items-center justify-center">
                        <Tag className="w-4 h-4 text-white" />
                    </div>
                </div>
            </div>

            <div className="flex flex-col items-center gap-1 text-center">
                <div className="flex items-baseline gap-1">
                    <span className="text-xs sm:text-sm font-bold text-zinc-700 tracking-wide">
                        {cleanLabel}
                    </span>
                    <span className="inline-flex items-center gap-0.5 ml-0.5">
                        <span className="w-1 h-1 rounded-full bg-orange-500 animate-bounce [animation-delay:-0.3s]" />
                        <span className="w-1 h-1 rounded-full bg-orange-500 animate-bounce [animation-delay:-0.15s]" />
                        <span className="w-1 h-1 rounded-full bg-orange-500 animate-bounce" />
                    </span>
                </div>
                {sublabel && (
                    <span className="text-[11px] text-zinc-400 font-medium">
                        {sublabel}
                    </span>
                )}
            </div>
        </div>
    );
}
