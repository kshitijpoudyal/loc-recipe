"use client";
import React, {Suspense, useEffect} from "react";
import Link from "next/link";
import {useRouter, useSearchParams} from "next/navigation";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import {useRecipes} from "@/app/components/baseComponents/RecipeProvider";
import ReelMaker from "@/app/components/reels/ReelMaker";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";

function MakeReel() {
    const router = useRouter();
    const id = useSearchParams().get("recipe");
    const {user, authLoading} = useAuth();
    const {recipes, loading} = useRecipes();
    const recipe = recipes.find(r => r.recipeId === id);

    useEffect(() => {
        if (!authLoading && !user) redirectToLogin(router);
    }, [router, user, authLoading]);

    if (authLoading || !user) return <LoaderComponent loading={true} message={authLoading ? undefined : "Sign in to make a reel…"}/>;
    if (!recipe && loading) return <LoaderComponent loading={true}/>;

    return (
        <section className="pt-[calc(3.5rem+env(safe-area-inset-top)+1rem)] md:pt-28 min-h-screen bg-background">
            {recipe ? <ReelMaker key={recipe.recipeId} recipe={recipe} uid={user.uid}/> : (
                <div className="max-w-md mx-auto px-6 pt-10 text-center space-y-4">
                    <h1 className="font-headline text-3xl font-bold text-on-surface">Recipe not found</h1>
                    <p className="font-body text-on-surface-variant">It may have been deleted or made private. Open another recipe and choose Make a reel.</p>
                    <Link href="/" className="pressable inline-flex items-center h-12 px-6 rounded-full bg-primary text-on-primary font-body font-semibold">See recipes</Link>
                </div>
            )}
        </section>
    );
}

export default function MakeReelPage() {
    return (
        <Suspense fallback={<LoaderComponent loading={true}/>}>
            <MakeReel/>
        </Suspense>
    );
}
