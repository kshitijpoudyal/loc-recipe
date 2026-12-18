"use client";

import React, {useEffect} from "react";
import AddRecipeComponent from "@/app/components/pageComponents/AddRecipe";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRouter} from "next/navigation";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";

export default function AddRecipePage() {
    const router = useRouter();
    const {user, authLoading} = useAuth();

    useEffect(() => {
        if (!authLoading && !user) {
            redirectToLogin(router);
        }
    }, [router, user, authLoading]);

    if (authLoading || !user) {
        return <LoaderComponent loading={true} message={authLoading ? undefined : "Sign in to add a recipe…"}/>;
    }

    return (
        <section className="md:pt-16 min-h-screen bg-background">
            <AddRecipeComponent/>
        </section>
    );
}
