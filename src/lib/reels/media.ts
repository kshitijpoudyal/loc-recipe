import {isOwnPhoto} from "./photoUrl";
import {Picture, StepMedia} from "./types";

const MAX_SIDE = 1920;

/** Decode once and shrink, so a 12-megapixel phone photo isn't resampled on every frame. */
async function toPicture(blob: Blob): Promise<Picture> {
    const url = URL.createObjectURL(blob);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        return {image: canvas, width: canvas.width, height: canvas.height};
    } finally {
        URL.revokeObjectURL(url);
    }
}

/** The dish photo in a form a video can use, or null if its site won't share it. */
export async function loadRecipePhoto(url: string | undefined): Promise<Picture | null> {
    if (!url) return null;
    try {
        const res = await fetch(isOwnPhoto(url) ? `/api/recipe-photo?url=${encodeURIComponent(url)}` : url);
        return res.ok ? await toPicture(await res.blob()) : null;
    } catch {
        return null;
    }
}

export class MediaError extends Error {}

/** A creator's own photo or clip. It's only read here, never uploaded. */
export async function loadStepMedia(file: File): Promise<StepMedia> {
    if (!file.type.startsWith("video/")) {
        try {
            return await toPicture(file);
        } catch {
            throw new MediaError("That photo couldn’t be opened. Try a JPEG or PNG.");
        }
    }
    const unreadable = new MediaError("This browser can’t read that clip. Try another one, or a photo.");
    const {ALL_FORMATS, BlobSource, Input} = await import("mediabunny");
    const input = new Input({source: new BlobSource(file), formats: ALL_FORMATS});
    try {
        const track = await input.getPrimaryVideoTrack();
        if (!track || !await track.canDecode()) throw unreadable;
    } catch {
        throw unreadable;
    } finally {
        input.dispose();
    }

    const video = document.createElement("video");
    video.muted = video.loop = video.playsInline = true;
    video.preload = "auto";
    video.src = URL.createObjectURL(file);
    try {
        await new Promise<void>((resolve, reject) => {
            video.onloadeddata = () => resolve();
            video.onerror = () => reject(unreadable);
            setTimeout(() => reject(unreadable), 10_000);
            video.load();
        });
    } catch (e) {
        URL.revokeObjectURL(video.src);
        throw e;
    }
    return {image: video, width: video.videoWidth, height: video.videoHeight, clip: {file, video}};
}

export function releaseStepMedia(media: StepMedia | undefined) {
    if (!media?.clip) return;
    media.clip.video.pause();
    URL.revokeObjectURL(media.clip.video.src);
}
