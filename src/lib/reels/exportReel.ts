import {drawReel, REEL_HEIGHT, REEL_WIDTH, ReelModel, sceneAt} from "./draw";
import {ReelStyle, StepMedia} from "./types";

const FPS = 30;
const BITRATE = 5_000_000;

export class ReelExportError extends Error {}

export interface ExportedReel {
    blob: Blob;
    thumb: Blob;
    seconds: number;
}

interface ExportOptions {
    signal: AbortSignal;
    onProgress: (fraction: number) => void;
}

/** Hand the page a moment to paint the progress bar and react to Cancel. */
const breathe = () => new Promise<void>(resolve => setTimeout(resolve));

/** Make the video on this device, frame by frame, as fast as it can encode. Nothing is uploaded. */
export async function exportReel(style: ReelStyle, preview: ReelModel, {signal, onProgress}: ExportOptions): Promise<ExportedReel> {
    if (typeof VideoEncoder === "undefined") {
        throw new ReelExportError("This browser can’t make videos. Update it, or try Safari or Chrome.");
    }
    const {ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, CanvasSource, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output} = await import("mediabunny");

    // H.264 plays everywhere people post; the others are for browsers that can't write it
    const codec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], {width: REEL_WIDTH, height: REEL_HEIGHT, bitrate: BITRATE});
    if (!codec) throw new ReelExportError("This device can’t make a video this size. Try a newer phone or a computer.");

    const canvas = document.createElement("canvas");
    canvas.width = REEL_WIDTH;
    canvas.height = REEL_HEIGHT;
    const c = canvas.getContext("2d", {alpha: false})!;

    // Clips are read frame by frame from the file, so the preview keeps its own copy
    const model: ReelModel = {...preview, media: preview.media.map(m => m && {...m})};
    const inputs: {dispose: () => void}[] = [];
    const frames = new Map<StepMedia, AsyncGenerator<{canvas: CanvasImageSource & {width: number; height: number}} | null, void, unknown>>();
    for (const scene of model.scenes) {
        const media = scene.kind === "step" && style === "cards" ? model.media[scene.step] : undefined;
        if (!media?.clip) continue;
        const input = new Input({source: new BlobSource(media.clip.file), formats: ALL_FORMATS});
        inputs.push(input);
        const track = await input.getPrimaryVideoTrack();
        if (!track) continue;
        const first = await track.getFirstTimestamp();
        const length = Math.max(.1, await track.computeDuration() - first);
        const wanted = Math.ceil((scene.start + scene.length) * FPS) - Math.ceil(scene.start * FPS) + 1;
        const portrait = media.height > media.width;
        const sink = new CanvasSink(track, {...(portrait ? {width: Math.min(1080, media.width)} : {height: Math.min(1080, media.height)}), poolSize: 3});
        // A clip shorter than its step starts again
        const times = Array.from({length: wanted}, (_, i) => first + (i / FPS) % length);
        frames.set(media, sink.canvasesAtTimestamps(times));
    }

    const output = new Output({format: new Mp4OutputFormat({fastStart: "in-memory"}), target: new BufferTarget()});
    const source = new CanvasSource(canvas, {codec, bitrate: BITRATE, keyFrameInterval: 2});
    output.addVideoTrack(source, {frameRate: FPS});

    const lock = await navigator.wakeLock?.request("screen").catch(() => null);
    let thumb: Blob | null = null;
    try {
        await output.start();
        const total = Math.round(model.duration * FPS);
        // Halfway through the opening the title is up, which makes the best cover
        const cover = Math.round(model.scenes[0].length * .6 * FPS);
        let last = performance.now();
        for (let i = 0; i < total; i++) {
            signal.throwIfAborted();
            const t = i / FPS;
            const scene = model.scenes[sceneAt(model, t)];
            const media = scene.kind === "step" ? model.media[scene.step] : undefined;
            const frame = media && frames.get(media);
            if (media && frame) {
                const next = (await frame.next()).value;
                if (next) {
                    media.image = next.canvas;
                    media.width = next.canvas.width;
                    media.height = next.canvas.height;
                }
            }
            drawReel(c, style, model, t);
            if (i === cover) thumb = await thumbnail(canvas);
            await source.add(t, 1 / FPS);
            if (performance.now() - last > 50) {
                onProgress(i / total);
                await breathe();
                last = performance.now();
            }
        }
        await output.finalize();
        onProgress(1);
        return {blob: new Blob([output.target.buffer!], {type: "video/mp4"}), thumb: thumb ?? await thumbnail(canvas), seconds: model.duration};
    } catch (e) {
        if (output.state !== "finalized") await output.cancel().catch(() => {});
        throw e;
    } finally {
        for (const generator of frames.values()) await generator.return?.().catch(() => {});
        inputs.forEach(i => i.dispose());
        lock?.release().catch(() => {});
    }
}

function thumbnail(from: HTMLCanvasElement): Promise<Blob> {
    const small = document.createElement("canvas");
    small.width = 432;
    small.height = 768;
    small.getContext("2d")!.drawImage(from, 0, 0, small.width, small.height);
    return new Promise((resolve, reject) => small.toBlob(b => b ? resolve(b) : reject(new Error("No thumbnail")), "image/jpeg", .85));
}
