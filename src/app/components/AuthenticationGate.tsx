"use client"

import React, {useEffect} from "react";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {useRouter} from "next/navigation";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";
import {LoaderComponent} from "@/app/components/baseComponents/LoaderView";

interface AuthenticationGateProps {
    children: React.ReactNode;
}

export const AuthenticationGate: React.FC<AuthenticationGateProps> = ({children}) => {
    const router = useRouter();
    const {user, authLoading} = useAuth();

    useEffect(() => {
        if (!authLoading && !user) {
            redirectToLogin(router);
        }
    }, [router, user, authLoading]);

    return (
        <section className="min-h-screen bg-background px-4 pt-[calc(3.5rem+env(safe-area-inset-top)+1.5rem)] md:pt-28 pb-16">
            {user ? (
                <div>{children}</div>
            ) : (
                <LoaderComponent loading={true} message={authLoading ? undefined : "Taking you to sign in…"}/>
            )}
        </section>
    );
}
