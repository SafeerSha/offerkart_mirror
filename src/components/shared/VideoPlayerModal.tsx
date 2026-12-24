"use client";

import React from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ExternalLink, Play, Store, X } from "lucide-react";
import { getSocialEmbedInfo, getSocialThumbnail, getYouTubeVideoId, cn } from "@/lib/utils";

interface VideoPlayerModalProps {
    isOpen: boolean;
    onClose: () => void;
    videoUrl?: string | null;
    platform?: string | null;
    title?: string | null;
    subtitle?: string | null;
    posterUrl?: string | null;
}

function getSafeInstagramPermalink(rawUrl?: string | null): string | null {
    if (!rawUrl) return null;
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "https:") return null;
        const host = parsed.hostname.toLowerCase();
        if (host !== "instagram.com" && host !== "www.instagram.com") return null;
        const match = parsed.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
        if (!match?.[1]) return null;
        const isReel = /\/reels?\//i.test(parsed.pathname);
        return `https://www.instagram.com/${isReel ? "reel" : "p"}/${match[1]}/`;
    } catch {
        return null;
    }
}

export default function VideoPlayerModal({
    isOpen,
    onClose,
    videoUrl,
    platform,
    title,
    subtitle,
    posterUrl,
}: VideoPlayerModalProps) {
    const isYouTube = platform?.toLowerCase() === "youtube" || (videoUrl && (videoUrl.includes("youtube") || videoUrl.includes("youtu.be")));
    const isInstagram = platform?.toLowerCase() === "instagram" || (videoUrl && videoUrl.includes("instagram.com"));
    const youtubeVideoId = videoUrl ? getYouTubeVideoId(videoUrl) : null;
    const isVerticalShorts = isYouTube && videoUrl?.includes("/shorts/");
    const isVertical = isInstagram || isVerticalShorts || (videoUrl && (videoUrl.includes("tiktok.com") || videoUrl.includes("/reel/") || videoUrl.includes("/reels/")));

    const instagramPermalink = isInstagram ? getSafeInstagramPermalink(videoUrl) : null;
    const instagramPoster = isInstagram
        ? ((videoUrl ? getSocialThumbnail("instagram", videoUrl) : null) || posterUrl)
        : null;
    const embedInfo = videoUrl && (platform || isYouTube) ? getSocialEmbedInfo(platform || (isYouTube ? "youtube" : ""), videoUrl) : null;
    const isDirectVideo = videoUrl?.match(/\.(mp4|webm|ogg|mov)(\?.*)?$/i);

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                hideCloseButton={true}
                overlayClassName="bg-slate-900/60 dark:bg-black/80 backdrop-blur-md"
                className={cn(
                    "p-0 bg-transparent border-0 shadow-none focus:outline-none flex flex-col justify-center items-center max-h-[92dvh] w-[calc(100vw-24px)] my-auto overflow-hidden",
                    isVertical ? "max-w-[400px]" : "max-w-4xl"
                )}
            >
                {/* Screen Reader accessible Dialog elements */}
                <div className="sr-only">
                    <DialogTitle>{title || "Promotional Video"}</DialogTitle>
                    <DialogDescription>{subtitle ? `By ${subtitle}` : "Promotional Ad Video"}</DialogDescription>
                </div>

                <div className="relative w-full flex flex-col select-none max-h-[92dvh]">
                    {/* 1. Header Row: Floating Pills ABOVE the Player */}
                    <div className="w-full flex items-center justify-between gap-2 pb-2.5 px-1 shrink-0">
                        {/* Left: Pill-shaped badges for Shop Name & Title */}
                        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                            {subtitle && (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 text-orange-600 dark:text-orange-400 text-xs font-semibold shadow-md shrink-0">
                                    <Store className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate max-w-[130px] sm:max-w-[180px]">{subtitle}</span>
                                </div>
                            )}
                            {title && (
                                <div className="inline-flex items-center px-3.5 py-1 rounded-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 text-slate-900 dark:text-white text-xs font-bold shadow-md truncate max-w-[150px] sm:max-w-[260px]">
                                    <span className="truncate">{title}</span>
                                </div>
                            )}
                        </div>

                        {/* Right: Pill-shaped badges for Original link & Close Button */}
                        <div className="flex items-center gap-1.5 shrink-0">
                            {videoUrl && !isInstagram && (
                                <a
                                    href={videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 hover:bg-white dark:bg-slate-900/90 dark:hover:bg-slate-900 backdrop-blur-md text-slate-700 hover:text-slate-900 dark:text-white/90 text-xs font-semibold border border-slate-200/80 dark:border-slate-700/80 shadow-md transition-all active:scale-95"
                                    title="Open on original platform"
                                >
                                    <ExternalLink className="w-3.5 h-3.5 text-orange-500" />
                                    <span>Original</span>
                                </a>
                            )}
                            <button
                                onClick={onClose}
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/95 hover:bg-white dark:bg-slate-900/90 dark:hover:bg-slate-900 backdrop-blur-md text-slate-700 hover:text-slate-950 dark:text-white flex items-center justify-center transition-all shadow-md active:scale-95 border border-slate-200/80 dark:border-slate-700/80 flex-shrink-0"
                                aria-label="Close video player"
                            >
                                <X className="w-4 h-4 sm:w-5 sm:h-5" />
                            </button>
                        </div>
                    </div>

                    {/* 2. Video Player Screen Container */}
                    <div className="relative w-full bg-black rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-200/40 dark:border-slate-800 flex items-center justify-center flex-1 min-h-0">
                        {isYouTube && youtubeVideoId ? (
                            /* Native YouTube Embed Player with full native controls */
                            <div className={`relative w-full flex items-center justify-center ${isVerticalShorts ? "h-[70dvh] max-h-[580px] aspect-[9/16] mx-auto" : "aspect-video max-h-[75dvh]"}`}>
                                <iframe
                                    src={`https://www.youtube.com/embed/${youtubeVideoId}?autoplay=1&controls=1&playsinline=1&rel=0`}
                                    className="w-full h-full border-0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                />
                            </div>
                        ) : isInstagram && instagramPermalink ? (
                            /* Clean full-bleed Instagram Reel preview card + native deep link (zero iframe quirks) */
                            <a
                                href={instagramPermalink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group relative w-full aspect-[9/16] max-h-[76dvh] flex items-center justify-center bg-zinc-950 overflow-hidden"
                            >
                                {instagramPoster && (
                                    <>
                                        {/* Blurred ambient fill */}
                                        <img
                                            src={instagramPoster}
                                            alt=""
                                            aria-hidden="true"
                                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-55"
                                        />
                                        {/* Crisp foreground preview */}
                                        <img
                                            src={instagramPoster}
                                            alt={title || "Instagram Reel preview"}
                                            className="absolute inset-0 z-10 w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                                        />
                                    </>
                                )}

                                {/* Dark readability scrim */}
                                <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/80 via-black/15 to-black/30" />

                                {/* Top-left Instagram Reel pill */}
                                <span className="absolute top-3.5 left-3.5 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white shadow-lg">
                                    Reel
                                </span>

                                {/* Center play button */}
                                <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                                    <span className="w-16 h-16 rounded-full bg-white/95 text-orange-600 flex items-center justify-center shadow-2xl transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
                                        <Play className="w-7 h-7 fill-orange-500 text-orange-500 ml-1" />
                                    </span>
                                </div>

                                {/* Bottom CTA overlay */}
                                <div className="absolute inset-x-0 bottom-0 z-30 p-4 flex flex-col items-center gap-2 text-center">
                                    {title && (
                                        <p className="text-white text-sm font-semibold line-clamp-1 drop-shadow">
                                            {title}
                                        </p>
                                    )}
                                    <span className="inline-flex items-center justify-center gap-2 w-full max-w-[260px] py-2.5 px-5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-orange-500/30 group-hover:from-amber-600 group-hover:to-orange-600 transition-colors">
                                        <ExternalLink className="w-4 h-4 shrink-0" />
                                        <span>Watch on Instagram</span>
                                    </span>
                                </div>
                            </a>
                        ) : isDirectVideo ? (
                            /* Native HTML5 Video File with Native Controls */
                            <div className="relative w-full aspect-video max-h-[75dvh]">
                                <video
                                    src={videoUrl!}
                                    controls
                                    autoPlay
                                    playsInline
                                    className="w-full h-full object-contain"
                                />
                            </div>
                        ) : embedInfo?.embedUrl ? (
                            /* Fallback native embed frame */
                            <div className="w-full aspect-video max-h-[75dvh]">
                                <iframe
                                    src={embedInfo.embedUrl}
                                    className="w-full h-full border-0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                />
                            </div>
                        ) : (
                            /* Non-playable external URL fallback */
                            <div className="text-white p-8 sm:p-12 text-center flex flex-col items-center">
                                <p className="mb-4 text-slate-300 text-sm">This video format is optimized for direct viewing on its platform.</p>
                                {videoUrl && (
                                    <a
                                        href={videoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold hover:from-amber-600 hover:to-orange-600 transition-all shadow-lg shadow-orange-500/25"
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        Watch on {platform || "Source"}
                                    </a>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
