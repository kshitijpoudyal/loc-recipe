"use client";

import {Switch as HeadlessSwitch} from "@headlessui/react";

export default function Switch({checked, onChange, label, disabled}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    disabled?: boolean;
}) {
    return (
        <HeadlessSwitch
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            aria-label={label}
            className="group shrink-0 inline-flex h-8 w-[3.25rem] items-center rounded-full bg-outline p-1 transition-colors duration-200 data-[checked]:bg-primary data-[disabled]:opacity-40"
        >
            <span className="h-6 w-6 rounded-full bg-surface-container-lowest transition-transform duration-200 group-data-[checked]:translate-x-5 motion-reduce:transition-none"/>
        </HeadlessSwitch>
    );
}
