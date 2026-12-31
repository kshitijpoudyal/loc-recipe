"use client";

import React, {useState} from "react";
import Image, {ImageProps} from "next/image";
import {isOptimizableImage} from "@/app/utils/imageUtils";

type RecipeImageProps = Omit<ImageProps, "src" | "alt" | "onLoad" | "onError"> & {
    src?: string | null;
    alt?: string;
    /** Size of the placeholder icon, e.g. "text-5xl". */
    iconClass?: string;
};

/** A recipe photo that fades in once loaded, and a placeholder when there is none or it can't load. */
export default function RecipeImage({src, alt = "", iconClass = "text-2xl", className = "", ...props}: RecipeImageProps) {
    const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    if (!src || failedSrc === src) {
        return (
            <span className={`${props.fill ? "absolute inset-0" : "w-full h-full"} flex items-center justify-center bg-surface-container-high text-outline`}>
                <span className={`material-symbols-outlined ${iconClass}`} aria-hidden="true">restaurant</span>
            </span>
        );
    }

    return (
        <Image
            key={src}
            unoptimized={!isOptimizableImage(src)}
            {...props}
            src={src}
            alt={alt}
            data-loaded={loadedSrc === src}
            onLoad={() => setLoadedSrc(src)}
            onError={() => setFailedSrc(src)}
            className={`img-reveal ${className}`}
        />
    );
}
