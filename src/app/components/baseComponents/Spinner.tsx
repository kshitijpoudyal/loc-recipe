/** Small progress ring for buttons; takes the button's text colour. */
export default function Spinner() {
    return <span aria-hidden="true" className="inline-block w-4 h-4 flex-shrink-0 rounded-full border-2 border-current !border-r-transparent animate-spin"/>;
}
