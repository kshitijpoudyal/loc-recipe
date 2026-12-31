"use client";
import React, {useEffect} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import MyReels from "@/app/components/reels/MyReels";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";

export default function MyReelsPage() {
    const router = useRouter();
    const {user, authLoading} = useAuth();

    useEffect(() => {
        if (!authLoading && !user) redirectToLogin(router);
    }, [router, user, authLoading]);

    if (authLoading || !user) return <LoaderComponent loading={true} message={authLoading ? undefined : "Sign in to see your reels…"}/>;

    return (
        <section className="pt-[calc(3.5rem+env(safe-area-inset-top)+1.5rem)] md:pt-28 min-h-screen bg-background">
            <MyReels key={user.uid} uid={user.uid}/>
        </section>
    );
}
