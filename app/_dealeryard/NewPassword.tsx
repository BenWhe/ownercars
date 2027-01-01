import { memo, useEffect, type RefObject } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/dealers/rules";

/**
 * The password box on the sign-up forms. React rewrites an input's name, type
 * and value each time it renders, which can close Safari's "Use strong
 * password" popup. So the browser keeps the value, read through `inputRef` on
 * submit, and memo leaves the box alone while the rest of the form changes.
 * React also rewrites a box after every edit it hears about, even one it
 * doesn't control, so edits are handled here and never reach it.
 * Pass a stable `onEdit`.
 */
export default memo(function NewPassword({
  id,
  error,
  inputRef,
  onEdit,
}: {
  id: string;
  error?: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onEdit: () => void;
}) {
  useEffect(() => {
    const box = inputRef.current;
    const edited = (e: Event) => {
      e.stopPropagation();
      onEdit();
    };
    box?.addEventListener("input", edited);
    box?.addEventListener("change", edited);
    return () => {
      box?.removeEventListener("input", edited);
      box?.removeEventListener("change", edited);
    };
  }, [inputRef, onEdit]);

  return (
    <label htmlFor={id}>
      Password
      <input
        ref={inputRef}
        id={id}
        name="new-password"
        type="password"
        autoComplete="new-password"
        maxLength={72}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
      />
      <p className="field-hint" id={`${id}-hint`}>At least {MIN_PASSWORD_LENGTH} characters.</p>
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
    </label>
  );
});
