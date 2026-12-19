"use client";
import React, {Suspense, useEffect} from "react";
import {RegisterComponent} from "@/app/components/pageComponents/Register";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRouter} from "next/navigation";
import {redirectAfterSignIn} from "@/app/utils/routerUtils/RouterUtils";

export default function RegisterPage() {
    const router = useRouter();
    const {user, authLoading} = useAuth();

    useEffect(() => {
        if (!authLoading && user) {
            redirectAfterSignIn(router);
        }
    }, [router, user, authLoading]);

    // Don't flash the form at someone who is already signed in.
    if (authLoading || user) {
        return <LoaderComponent loading={true}/>;
    }

    return (
        <div className="min-h-screen bg-surface flex items-center justify-center p-0 md:p-8">
            <Suspense fallback={<LoaderComponent loading={true}/>}>
                <RegisterComponent/>
            </Suspense>
        </div>
    );
}
