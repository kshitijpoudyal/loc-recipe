"use client";

import React, {createContext, startTransition, useCallback, useContext, useEffect, useRef, useState} from "react";
import {Recipe} from "@/app/data/DataInterface";
import {fetchAllRecipes} from "@/app/utils/firebaseUtils/Recipe";
import {isAdminRole} from "@/app/config/roles";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";

interface RecipeContextType {
    recipes: Recipe[];
    loading: boolean;
    invalidate: () => void;
}

const RecipeContext = createContext<RecipeContextType>({
    recipes: [],
    loading: true,
    invalidate: () => {},
});

export const RecipeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
    const {user, role, authLoading} = useAuth();
    const isAdmin = isAdminRole(role);
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [loading, setLoading] = useState(true);

    const loadedFor = useRef<string | null>(null);

    const load = useCallback(async () => {
        const owner = user?.uid ?? "guest";
        // Skeletons only for a new person's first load; after an edit or delete the list updates in place
        if (loadedFor.current !== owner) setLoading(true);
        try {
            const next = await fetchAllRecipes(user?.uid, isAdmin);
            loadedFor.current = owner;
            // A transition, so the list animates to its new arrangement
            startTransition(() => setRecipes(next));
        } catch (err) {
            // Keep showing whatever we had rather than spinning forever.
            console.error("Error loading recipes:", err);
        } finally {
            startTransition(() => setLoading(false));
        }
    }, [user?.uid, isAdmin]);

    useEffect(() => {
        if (!authLoading) {
            load();
        }
    }, [load, authLoading]);

    return (
        <RecipeContext.Provider value={{recipes, loading, invalidate: load}}>
            {children}
        </RecipeContext.Provider>
    );
};

export const useRecipes = () => useContext(RecipeContext);
