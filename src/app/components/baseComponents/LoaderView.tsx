import React from "react";

interface LoaderComponentProps {
    loading: boolean;
    message?: string;
}

export const LoaderComponent: React.FC<LoaderComponentProps> = ({loading, message}) => {
    if (!loading) return null;
    return (
        <div role="status" aria-live="polite" className="flex flex-col items-center justify-center min-h-[100dvh] gap-4">
            <span className="w-8 h-8 rounded-full border-[3px] border-primary/15 border-t-primary animate-spin"/>
            {message ? (
                <p className="font-body text-sm text-on-surface-variant">{message}</p>
            ) : (
                <span className="sr-only">Loading</span>
            )}
        </div>
    );
};
