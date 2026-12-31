import {firebaseConfig} from "@/app/config/firebaseConfig";

const BUCKET_PREFIX = `/v0/b/${firebaseConfig.storageBucket}/o/`;

/** True for photos in this app's own storage bucket, the only ones /api/recipe-photo will fetch. */
export function isOwnPhoto(url: string): boolean {
    try {
        const {protocol, host, pathname} = new URL(url);
        return protocol === "https:" && host === "firebasestorage.googleapis.com" && pathname.startsWith(BUCKET_PREFIX);
    } catch {
        return false;
    }
}
