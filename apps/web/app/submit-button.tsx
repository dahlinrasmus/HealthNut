"use client";

import { useFormStatus } from "react-dom";

/** Disabled while saving, so a double tap does not submit twice. */
export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{label}</button>;
}
