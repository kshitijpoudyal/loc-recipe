import { CheckCircleIcon, XCircleIcon, XMarkIcon } from '@heroicons/react/20/solid';
import Presence from "@/app/components/baseComponents/Presence";
import {ErrorType} from "@/app/data/DataInterface";

interface AlertProps {
    message: string;
    type: ErrorType;
    onDismiss?: () => void;
}

export function Alert({ message, type, onDismiss }: AlertProps) {
    const alertStyles = {
        success: {
            bg: 'bg-primary-fixed',
            iconColor: 'text-primary',
            textColor: 'text-on-primary-fixed',
            buttonColor: 'text-on-primary-fixed hover:bg-on-surface/10',
        },
        error: {
            bg: 'bg-error-container',
            iconColor: 'text-error',
            textColor: 'text-on-error-container',
            buttonColor: 'text-on-error-container hover:bg-on-surface/10',
        },
    };

    const styles = alertStyles[type];
    const Icon = type === "error" ? XCircleIcon : CheckCircleIcon;

    return (
        <div role={type === "error" ? "alert" : "status"} className={`rounded-2xl p-4 ${styles.bg}`}>
            <div className="flex">
                <div className="shrink-0">
                    <Icon aria-hidden="true" className={`h-5 w-5 ${styles.iconColor}`} />
                </div>
                <div className="ml-3">
                    <p className={`text-sm font-medium ${styles.textColor}`}>{message}</p>
                </div>
                {onDismiss && (
                    <div className="ml-auto pl-3">
                        <div className="-mx-1.5 -my-1.5">
                            <button
                                type="button"
                                onClick={onDismiss}
                                className={`pressable inline-flex rounded-full p-1.5 ${styles.buttonColor}`}
                            >
                                <span className="sr-only">Dismiss</span>
                                <XMarkIcon aria-hidden="true" className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

/** An Alert pinned near the top of the screen, for page-level feedback. Shown while `message` is set. */
export function FloatingAlert({message, ...props}: Omit<AlertProps, "message"> & {message: string | null}) {
    return (
        <div className="fixed top-[calc(4.25rem+env(safe-area-inset-top))] md:top-20 inset-x-0 mx-auto z-[90] w-full max-w-sm px-4 pointer-events-none">
            <Presence show={!!message} variant="toast" className="pointer-events-auto rounded-2xl shadow-[0_12px_40px_rgba(24,29,20,0.18)]">
                <Alert message={message ?? ""} {...props}/>
            </Presence>
        </div>
    );
}
