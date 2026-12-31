export function reelFile(title: string, video: Blob): File {
    const name = title.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase();
    return new File([video], `${name || "recipe"}-reel.mp4`, {type: "video/mp4"});
}

export const canShare = (file: File) => typeof navigator !== "undefined" && !!navigator.canShare?.({files: [file]});

export function downloadReel(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Open the share sheet, where phones also offer "Save Video". */
export async function shareReel(file: File) {
    try {
        await navigator.share({files: [file]});
    } catch (e) {
        // Closing the share sheet isn't an error
        if (!(e instanceof DOMException && e.name === "AbortError")) downloadReel(file);
    }
}

export const formatSize = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
export function formatSeconds(seconds: number): string {
    const s = Math.round(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
