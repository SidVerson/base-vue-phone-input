
// Constants

export const NO_AUTOCOMPLETE_TOKEN = 'new-phone-input'

export const NO_AUTOCOMPLETE_DECOY_ATTR = 'data-autocomplete-decoy'

export const NO_AUTOCOMPLETE_ATTRIBUTES: readonly NoAutocompleteAttribute[] = [
    'autocomplete',
    'autocorrect',
    'autocapitalize',
    'spellcheck',
    'name',
    'id',
    'readonly',
]


// Types

type NoAutocompleteAttribute =
    | 'autocomplete'
    | 'autocorrect'
    | 'autocapitalize'
    | 'spellcheck'
    | 'name'
    | 'id'
    | 'readonly'

type NoAutocompleteSnapshot = Record<NoAutocompleteAttribute, string | null>


// Functions

export function useNoAutocomplete(
    getPhoneInput: () => HTMLInputElement | undefined
) {

    // Defining the variables

    let readonlyLocked = true
    let activeInput: HTMLInputElement | undefined
    let activeSnapshot: NoAutocompleteSnapshot | undefined


    // Defining the functions

    function createSnapshot(input: HTMLInputElement): NoAutocompleteSnapshot {
        // Capture original attributes so the component can be fully restored.
        return NO_AUTOCOMPLETE_ATTRIBUTES.reduce(
            (snapshot, attribute) => {
                snapshot[attribute] = input.getAttribute(attribute)
                return snapshot
            },
            {} as NoAutocompleteSnapshot
        )
    }

    function restoreSnapshot(input: HTMLInputElement): void {
        // Restore every tracked attribute to avoid side effects when mode is disabled.
        if (!activeSnapshot) return

        NO_AUTOCOMPLETE_ATTRIBUTES.forEach((attribute) => {
            const value = activeSnapshot?.[attribute]
            if (value === null) {
                input.removeAttribute(attribute)
                return
            }

            input.setAttribute(attribute, String(value || ''))
        })
    }

    function unlockReadonly(): void {
        // Let users edit only after a real interaction with the field.
        readonlyLocked = false
        if (!activeInput) return
        activeInput.removeAttribute('readonly')
    }

    function lockReadonly(): void {
        // Re-lock on blur to reduce aggressive re-autofill behaviors.
        readonlyLocked = true
        if (!activeInput) return
        activeInput.setAttribute('readonly', 'readonly')
    }

    function addListeners(input: HTMLInputElement): void {
        // Pointer and focus both unlock the field for mouse/touch/keyboard flows.
        input.addEventListener('focus', unlockReadonly)
        input.addEventListener('pointerdown', unlockReadonly)
        input.addEventListener('blur', lockReadonly)
    }

    function removeListeners(input: HTMLInputElement): void {
        // Always detach to prevent duplicate handlers across re-renders.
        input.removeEventListener('focus', unlockReadonly)
        input.removeEventListener('pointerdown', unlockReadonly)
        input.removeEventListener('blur', lockReadonly)
    }

    function applyAttributes(input: HTMLInputElement): void {
        // Use non-semantic token + text-input hints that commonly reduce autofill.
        input.setAttribute('autocomplete', NO_AUTOCOMPLETE_TOKEN)
        input.setAttribute('autocorrect', 'off')
        input.setAttribute('autocapitalize', 'off')
        input.setAttribute('spellcheck', 'false')

        if (!readonlyLocked) {
            input.removeAttribute('readonly')
            return
        }

        input.setAttribute('readonly', 'readonly')
    }

    function detachActiveInput(): void {
        // Full cleanup path for disable/unmount/DOM replacement.
        if (!activeInput) {
            readonlyLocked = true
            activeSnapshot = undefined
            return
        }

        removeListeners(activeInput)
        restoreSnapshot(activeInput)
        activeInput = undefined
        activeSnapshot = undefined
        readonlyLocked = true
    }

    function registerInput(input: HTMLInputElement): void {
        // Fast path: same input node, only refresh active attributes.
        if (activeInput === input) {
            applyAttributes(input)
            return
        }

        // Node changed (slot/default switch or rerender): restore previous and rebind.
        if (activeInput) {
            removeListeners(activeInput)
            restoreSnapshot(activeInput)
        }

        activeInput = input
        activeSnapshot = createSnapshot(input)
        addListeners(input)
        applyAttributes(input)
    }

    function sync(isEnabled: boolean = false): void {
        // Disabled mode must immediately revert all mutations.
        if (!isEnabled) {
            detachActiveInput()
            return
        }

        // Best-effort mode: locate current input and patch it.
        const input = getPhoneInput()
        if (!input) return

        registerInput(input)
    }

    function cleanup(): void {
        // Public cleanup for lifecycle hooks.
        detachActiveInput()
    }


    return { sync, cleanup }
}
