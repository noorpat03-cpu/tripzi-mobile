// Minimal toast replacement to avoid React runtime errors
export function useToast() {
  return {
    toast: () => {},
    dismiss: () => {},
    toasts: []
  };
}