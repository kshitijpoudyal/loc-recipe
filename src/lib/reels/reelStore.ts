import {ReelStyle} from "./types";

// Finished reels live in this browser's IndexedDB. They're never uploaded.

export interface SavedReel {
    id: string;
    /** Who made it. Someone else signing in on this device doesn't see it. */
    uid: string;
    recipeId: string;
    title: string;
    style: ReelStyle;
    createdAt: number;
    seconds: number;
    video: Blob;
    thumb: Blob;
}

const STORE = "reels";

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open("lochus-kitchen-reels", 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, {keyPath: "id"}).createIndex("uid", "uid");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    try {
        return await new Promise<T>((resolve, reject) => {
            const tx = db.transaction(STORE, mode);
            const req = work(tx.objectStore(STORE));
            // Wait for the transaction, not the request: running out of space only shows up here
            tx.oncomplete = () => resolve(req.result);
            tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
        });
    } finally {
        db.close();
    }
}

export async function saveReel(reel: SavedReel): Promise<void> {
    await run("readwrite", s => s.put(reel));
    // Ask the browser not to clear it when space runs low. It may say no.
    await navigator.storage?.persist?.().catch(() => false);
}

export async function listReels(uid: string): Promise<SavedReel[]> {
    const reels = await run<SavedReel[]>("readonly", s => s.index("uid").getAll(uid));
    return reels.sort((a, b) => b.createdAt - a.createdAt);
}

export const deleteReel = (id: string) => run("readwrite", s => s.delete(id));
