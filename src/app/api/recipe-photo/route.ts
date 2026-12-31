import {isOwnPhoto} from '@/lib/reels/photoUrl';

export const runtime = 'nodejs';

// Firebase Storage doesn't let other sites read a photo's pixels, which the reel maker needs to put
// it in a video. This passes the app's own photos through from the same origin.
export async function GET(req: Request) {
    const url = new URL(req.url).searchParams.get('url');
    if (!url || !isOwnPhoto(url)) return new Response('Not a recipe photo', {status: 400});

    try {
        // No redirects, so this can't be steered to another host
        const photo = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(15_000)});
        const type = photo.headers.get('content-type') ?? '';
        if (!photo.ok || !/^image\/(?:jpeg|png|webp|gif|avif|heic|heif)\b/.test(type)) {
            return new Response('Photo not found', {status: 404});
        }
        return new Response(photo.body, {
            headers: {
                'Content-Type': type,
                'Cache-Control': 'private, max-age=86400',
                'X-Content-Type-Options': 'nosniff',
            },
        });
    } catch (e) {
        console.error('Recipe photo error:', e);
        return new Response('Failed to fetch the photo', {status: 502});
    }
}
