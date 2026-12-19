"use client";

import React, {createContext, useCallback, useContext, useEffect, useState} from "react";
import {onAuthStateChanged, User} from "firebase/auth";
import {auth} from "@/app/config/firebase";
import {redirectToLogin} from "@/app/utils/routerUtils/RouterUtils";
import {handleGoogleRedirectResult} from "@/app/utils/firebaseUtils/User";
import {authErrorMessage} from "@/app/utils/auth/authErrors";
import {useRouter} from "next/navigation";

interface AuthProviderProps {
    children: React.ReactNode;
    shouldRedirectToLogin: boolean;
}

interface AuthContextType {
    user: User | null;
    authLoading: boolean;
    /** Message from a failed Google redirect sign-in, shown on the login/register pages. */
    redirectError: string | null;
    clearRedirectError: () => void;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    authLoading: true,
    redirectError: null,
    clearRedirectError: () => {},
});

export const AuthProvider: React.FC<AuthProviderProps> = ({children, shouldRedirectToLogin}) => {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [redirectError, setRedirectError] = useState<string | null>(null);

    const clearRedirectError = useCallback(() => setRedirectError(null), []);

    // Finish a Google redirect sign-in once, whatever page Google sent the person back to.
    useEffect(() => {
        handleGoogleRedirectResult().catch((err) => {
            console.error(err);
            setRedirectError(authErrorMessage(err, "google"));
        });
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (authUser) => {
            setUser(authUser);
            setAuthLoading(false);
            if (!authUser && shouldRedirectToLogin) {
                redirectToLogin(router);
            }
        });
        return () => unsubscribe();
    }, [router, shouldRedirectToLogin]);

    return (
        <AuthContext.Provider value={{user, authLoading, redirectError, clearRedirectError}}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);