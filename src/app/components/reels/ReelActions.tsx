"use client";

import React from "react";
import {canShare, downloadReel, reelFile, shareReel} from "@/lib/reels/share";

/** Share sheet where there is one (that's how a phone saves to Photos), otherwise a download. */
export function ShareReelButton({title, video, compact = false}: {title: string; video: Blob; compact?: boolean}) {
    const file = reelFile(title, video);
    const shares = canShare(file);
    const label = shares ? "Share or save to Photos" : "Download the video";
    return (
        <button
            type="button"
            // Straight from the tap, because phones refuse to open the share sheet after a wait
            onClick={() => shares ? shareReel(file) : downloadReel(file)}
            aria-label={compact ? label : undefined}
            title={compact ? label : undefined}
            className={compact
                ? "pressable w-14 h-11 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center"
                : "pressable lift w-full h-14 px-6 rounded-full bg-primary text-on-primary font-body font-semibold flex items-center justify-center gap-2.5"}
        >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{shares ? "ios_share" : "download"}</span>
            {!compact && label}
        </button>
    );
}
