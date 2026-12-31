// How each ingredient looks when it's drawn. First match wins, so specific names come first.

export type FoodShape =
    | "liquid" | "powder" | "strands" | "tube" | "grain" | "bead" | "cube" | "coin" | "ring" | "strip"
    | "leaf" | "shred" | "garlic" | "flake" | "egg" | "floret" | "chip" | "slab";

type Group = "veg" | "fruit" | "meat" | "powder" | "";

export interface FoodLook {
    shape: FoodShape;
    color: string;
    /** Outline or detail colour. */
    edge: string;
    group: Group;
}

const look = (shape: FoodShape, color: string, edge: string, group: Group = ""): FoodLook => ({shape, color, edge, group});

const LOOKS: [RegExp, FoodLook][] = [
    [/pepper flake|chil[il]i flake/, look("flake", "#c7261b", "#8f1710")],
    [/peanut butter|hummus|tahini/, look("liquid", "#d9b77a", "#b38f4f")],
    [/chocolate|cocoa nib|truffle/, look("chip", "#4a2413", "#2f1509")],
    [/cocoa/, look("powder", "#5b2f1a", "#3f1f10", "powder")],
    [/flour|baking (?:soda|powder)|cornstarch|corn starch/, look("powder", "#fffaf0", "#e2d5bb", "powder")],
    [/brown sugar/, look("powder", "#b9793a", "#94602c", "powder")],
    [/sugar|salt/, look("powder", "#ffffff", "#dcdcd2", "powder")],
    [/turmeric|curry powder/, look("powder", "#e3a01b", "#b87d0d", "powder")],
    [/chil[il]i powder|paprika|cayenne/, look("powder", "#c23a1c", "#93290f", "powder")],
    [/cinnamon|cumin|nutmeg|masala|asafoetida|garam|coriander powder|seasoning|spice/, look("powder", "#9a5a2b", "#74401b", "powder")],
    [/(?:black|white|ground) pepper|^pepper/, look("powder", "#3a332b", "#1e1a15", "powder")],
    [/dried (?:basil|oregano|thyme|herb)|oregano|thyme/, look("powder", "#5d7a3a", "#445c28", "powder")],
    [/garlic salt|garlic powder|onion powder/, look("powder", "#f1e3b8", "#d1bf88", "powder")],
    [/soy sauce|worcester|fish sauce|balsamic/, look("liquid", "#4b2412", "#34170a")],
    [/vanilla|maple|honey|syrup/, look("liquid", "#c77a1d", "#9c5b10")],
    [/lemon juice|lime juice|vinegar/, look("liquid", "#f1e58a", "#cdbf55")],
    [/coconut milk|milk|cream|yogh?urt|mayo/, look("liquid", "#fffdf5", "#dfd9c6")],
    [/butter/, look("cube", "#f8d65a", "#d9b02c")],
    [/oil|ghee/, look("liquid", "#dba51d", "#b58413")],
    [/water|stock|broth|wine/, look("liquid", "#bfe0e6", "#93bfc8")],
    [/tomato (?:paste|sauce|puree)|ketchup|passata/, look("liquid", "#cc3b22", "#9e2814")],
    [/spaghetti|linguine|fettuccine|noodle|ramen|vermicelli|wai wai/, look("strands", "#f5cc5c", "#c98b1e")],
    [/macaroni|penne|rigatoni|pasta/, look("tube", "#f5cc5c", "#c98b1e")],
    [/rice|oat|quinoa|couscous|sesame seed|snack mix/, look("grain", "#fff8e6", "#d9c79a")],
    [/chickpea|garbanzo|lentil|bean/, look("bead", "#e0b56a", "#b48a43")],
    [/\bpeas?\b|edamame/, look("bead", "#6fae3e", "#4c8425", "veg")],
    [/grape|blueberr|olives?\b/, look("bead", "#6d3b86", "#4c2562", "fruit")],
    [/egg ?plant/, look("coin", "#f3ecd2", "#56305f", "veg")],
    [/egg|yolk/, look("egg", "#ffffff", "#f3a81c")],
    [/garlic/, look("garlic", "#fff3d3", "#dcb66a", "veg")],
    [/onion|shallot|leek/, look("ring", "#f7e6f0", "#b06a9b", "veg")],
    [/ginger|potato/, look("cube", "#edd08a", "#bd9a4c", "veg")],
    [/tomato/, look("coin", "#e2492f", "#a92a15", "veg")],
    [/carrot|pumpkin|squash/, look("coin", "#f0821e", "#c05e0b", "veg")],
    [/cucumber|zucchini|courgette/, look("coin", "#cfe6a5", "#4f8a31", "veg")],
    [/bell pepper|capsicum/, look("strip", "#e0452c", "#a92a15", "veg")],
    [/broccoli|cauliflower/, look("floret", "#4d9a37", "#2f6d1f", "veg")],
    [/green chil/, look("flake", "#5aa336", "#397019", "veg")],
    [/chil[il]/, look("flake", "#c7261b", "#8f1710", "veg")],
    [/parsley|cilantro|coriander|basil|mint|lettuce|spinach|kale|herb|cabbage|spring onion|scallion/, look("leaf", "#3f8a2e", "#2b651e", "veg")],
    [/celery|vegetable|green/, look("cube", "#7db653", "#56892f", "veg")],
    [/mushroom/, look("coin", "#eadcc5", "#a98b64", "veg")],
    [/banana/, look("coin", "#fbeeb6", "#dcc25c", "fruit")],
    [/apple|pear/, look("cube", "#f6e9bd", "#cf4a35", "fruit")],
    [/orange|mango|peach|lemon|lime/, look("coin", "#f8a42c", "#d57d0e", "fruit")],
    [/berr|cherr/, look("bead", "#cf2f3f", "#981c2a", "fruit")],
    [/parmesan|pecorino|mozzarella|feta/, look("shred", "#fffbe8", "#dccb8f")],
    [/cheese|cheddar/, look("shred", "#f7b733", "#cf8d12")],
    [/tofu|paneer/, look("cube", "#fdf3d8", "#d8bf85")],
    [/chicken|turkey/, look("cube", "#eab98a", "#b9804c", "meat")],
    [/meat|beef|pork|lamb|bacon|guanciale|pancetta|sausage|ham|buff/, look("cube", "#b9583f", "#7d3321", "meat")],
    [/fish|salmon|shrimp|prawn|tuna/, look("strip", "#f59a7a", "#cb6a48", "meat")],
    [/bread|toast|tortilla|bun|naan|pita/, look("slab", "#edc887", "#b9803a")],
    [/nut|almond|cashew|walnut|pecan/, look("bead", "#b77a3f", "#82521f")],
];
const OTHER = look("cube", "#e9c48f", "#b78c52");

export function foodLook(name: string): FoodLook {
    const n = name.toLowerCase();
    return LOOKS.find(([r]) => r.test(n))?.[1] ?? OTHER;
}

const inGroup = (group: Group) => (name: string) => foodLook(name).group === group;
export const isVegetable = inGroup("veg");
export const isFruit = inGroup("fruit");
export const isMeat = inGroup("meat");
export const isPowder = inGroup("powder");
export const isPasta = (name: string) => ["strands", "tube"].includes(foodLook(name).shape);
