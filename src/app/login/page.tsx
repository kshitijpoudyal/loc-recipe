"use client";
import React, {Suspense, useEffect} from 'react';
import {LoginComponent} from "@/app/components/pageComponents/Login";
import {redirectAfterSignIn} from "@/app/utils/routerUtils/RouterUtils";
import {useRouter} from "next/navigation";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";

export default function LoginPage() {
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
                <LoginComponent/>
            </Suspense>
        </div>
    );
}
