"use client";

import React, {useState} from "react";
import {addMockRecipesToFirebase} from "@/app/data/mockData/RecipeMockData";
import {addMockScheduleToFirestore} from "@/app/data/mockData/DailyScheduleMockData";
import Presence from "@/app/components/baseComponents/Presence";
import Spinner from "@/app/components/baseComponents/Spinner";
import {AuthenticationGate} from "@/app/components/AuthenticationGate";
import {useAuth} from "@/app/components/baseComponents/AuthProvider";
import {globalUserId} from "@/app/config/firebase";

export default function AddMockDataForm() {
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const {user} = useAuth();

    const handleAction = async (action: () => Promise<void>, successMessage: string) => {
        setLoading(true);
        setMessage(null);
        try {
            await action();
            setMessage(successMessage);
        } catch (error) {
            console.error("Error:", error);
            setMessage("An error occurred. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (user && user.uid !== globalUserId) {
        return (
            <AuthenticationGate>
                <div className="max-w-xl mx-auto text-center rise-in">
                    <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">Not available</h1>
                    <p className="mt-3 font-body text-on-surface-variant">This page is only available to the recipe library account.</p>
                </div>
            </AuthenticationGate>
        );
    }

    const buttonCss = "pressable flex-1 h-12 px-6 rounded-full bg-error text-on-error font-body font-semibold text-[15px] hover:bg-error/90 disabled:opacity-60 flex items-center justify-center gap-2";

    return (
        <AuthenticationGate>
            <div className="max-w-xl mx-auto text-center rise-in">
                <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">Mock Data</h1>
                <div className="mt-8 flex flex-col sm:flex-row gap-3">
                    <button
                        type="button"
                        onClick={() => handleAction(addMockRecipesToFirebase, "Mock Recipes added successfully!")}
                        className={buttonCss}
                        disabled={loading}
                    >
                        {loading && <Spinner/>}
                        Add Mock Recipes
                    </button>
                    <button
                        type="button"
                        onClick={() => handleAction(addMockScheduleToFirestore, "Mock Weekly Schedule added successfully!")}
                        className={buttonCss}
                        disabled={loading}
                    >
                        {loading && <Spinner/>}
                        Add Mock Weekly Schedule
                    </button>
                </div>
                <Presence show={!!message}>
                    <p role="status" className="pt-4 font-body font-medium text-primary">{message}</p>
                </Presence>
            </div>
        </AuthenticationGate>
    );
}
