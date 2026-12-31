import { Dialog, DialogBackdrop, DialogPanel, DialogTitle, Description } from '@headlessui/react';

interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm: () => void;
    onCancel: () => void;
    variant?: 'danger' | 'default';
}

// An alert, not a sheet: it appears in place (no travel), so it's a quick fade with a slight
// settle in scale. Cancel is the default focus so Return never triggers a destructive action.
export default function ConfirmDialog({
    isOpen,
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    onConfirm,
    onCancel,
    variant = 'default',
}: ConfirmDialogProps) {
    return (
        <Dialog open={isOpen} onClose={onCancel} className="relative z-[80] vt-overlay" style={{viewTransitionName: "confirm-dialog"}}>
            <DialogBackdrop
                transition
                className="fixed inset-0 bg-on-surface/35 transition-opacity duration-200 ease-out data-[closed]:opacity-0"
            />
            <div className="fixed inset-0 flex items-center justify-center p-6">
                <DialogPanel
                    transition
                    className="w-full max-w-[20rem] rounded-[1.5rem] bg-surface-container-lowest/95 backdrop-blur-xl p-6 text-center shadow-[0_24px_64px_rgba(24,29,20,0.24)] transition duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] data-[closed]:scale-95 data-[closed]:opacity-0 motion-reduce:data-[closed]:scale-100"
                >
                    <DialogTitle className="font-headline text-xl font-bold text-on-surface">{title}</DialogTitle>
                    <Description className="mt-2 font-body text-[15px] leading-snug text-on-surface-variant">{message}</Description>
                    <div className="mt-6 grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            autoFocus
                            onClick={onCancel}
                            className="pressable h-11 rounded-full font-body font-semibold text-[15px] text-on-surface bg-on-surface/5 hover:bg-on-surface/10"
                        >
                            {cancelLabel}
                        </button>
                        <button
                            type="button"
                            onClick={onConfirm}
                            className={`pressable h-11 rounded-full font-body font-semibold text-[15px] ${
                                variant === 'danger'
                                    ? 'bg-error text-on-error hover:bg-error/90'
                                    : 'bg-primary text-on-primary hover:bg-primary/90'
                            }`}
                        >
                            {confirmLabel}
                        </button>
                    </div>
                </DialogPanel>
            </div>
        </Dialog>
    );
}
