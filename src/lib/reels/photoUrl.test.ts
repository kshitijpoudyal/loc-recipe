import {expect, it} from "vitest";
import {isOwnPhoto} from "./photoUrl";

const own = "https://firebasestorage.googleapis.com/v0/b/loc-recipe.firebasestorage.app/o/";

it("accepts only this app's bucket", () => {
    expect(isOwnPhoto(`${own}recipe%2Fa.webp?alt=media&token=x`)).toBe(true);
    for (const url of [
        "https://firebasestorage.googleapis.com/v0/b/other/o/a.jpg",
        `${own}../../other/o/a.jpg`,
        own.replace("https", "http") + "a.jpg",
        own.replace(".com/", ".com.evil.test/") + "a.jpg",
        own.replace("firebasestorage", "x@evil.test/firebasestorage") + "a.jpg",
        "https://169.254.169.254/latest", "/etc/passwd", "",
    ]) expect(isOwnPhoto(url), url).toBe(false);
});
