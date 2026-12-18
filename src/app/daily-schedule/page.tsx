"use client";
import React, {useEffect} from 'react';
import {useRouter} from "next/navigation";
import DailyScheduleComponent from "@/app/components/pageComponents/DailySchedule";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";

export default function DailySchedulePage() {
    const router = useRouter();
    const {user, authLoading} = useAuth();

    // The planner is per-user; without this a signed-out visitor waited on a skeleton forever
    useEffect(() => {
        if (!authLoading && !user) redirectToLogin(router);
    }, [router, user, authLoading]);

    if (authLoading || !user) {
        return <LoaderComponent loading={true} message={authLoading ? undefined : "Sign in to see your meal plan…"}/>;
    }

    return (
        <section className="pt-[calc(3.5rem+env(safe-area-inset-top)+1.5rem)] md:pt-28 min-h-screen bg-background">
            <DailyScheduleComponent/>
        </section>
    );
}
