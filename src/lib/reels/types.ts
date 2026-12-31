export type ReelStyle = "cards" | "pan" | "line";

/** What a step's drawing shows. The first group are places food goes; the rest are single things. */
export const ARTS = [
    "pan", "pot", "bowl", "board", "oven", "plate", "clock",
    "cup", "roll", "garlic", "chili", "leaf", "noodles", "egg",
] as const;
export type Art = typeof ARTS[number];

/** The drawings the "In the pan" style can show. */
export const VESSELS = ["pan", "pot", "bowl", "board", "oven", "plate", "clock"] as const;
export type Vessel = typeof VESSELS[number];

export const ART_LABELS: Record<Art, string> = {
    pan: "Frying pan", pot: "Pot", bowl: "Bowl", board: "Chopping", oven: "Oven", plate: "Serving", clock: "Waiting",
    cup: "Measuring cup", roll: "Rolling pin", garlic: "Garlic", chili: "Chili", leaf: "Herbs", noodles: "Noodles", egg: "Egg",
};

export const REEL_STYLES: {id: ReelStyle; name: string; description: string}[] = [
    {id: "cards", name: "Step cards", description: "Uses the dish photo, or your own photo or clip for each step."},
    {id: "pan", name: "In the pan", description: "Ingredients drop in as you cook. No photos needed."},
    {id: "line", name: "One line", description: "A single line draws every step. No photos needed."},
];

export interface ReelStep {
    /** The recipe step this came from, shown to the creator while they edit. */
    source: string;
    title: string;
    note: string;
    art: Art;
    /** Indexes into `ReelScript.ingredients` for what goes in during this step. */
    uses: number[];
    stirs: boolean;
    included: boolean;
}

export interface ReelIngredient {
    amount: string;
    name: string;
}

export interface ReelScript {
    title: string;
    facts: string[];
    ingredients: ReelIngredient[];
    steps: ReelStep[];
    ending: string;
    signOff: string;
}

/** Something to draw: the dish photo, or a creator's own photo or clip for one step. */
export interface Picture {
    image: CanvasImageSource;
    width: number;
    height: number;
}

export interface StepMedia extends Picture {
    /** For a clip: the file to read frames from, and the element that plays it in the preview. */
    clip?: {file: Blob; video: HTMLVideoElement};
}
