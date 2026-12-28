// Daylight Shrine parchment form controls: RpgField, RpgInput, RpgSelect, RpgTextarea.
import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "./cx";

export interface RpgFieldProps {
  label?: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Labelled parchment field container with consistent spacing, helper copy, and accessible error text. */
export function RpgField({ label, htmlFor, hint, error, children, className }: RpgFieldProps) {
  return (
    <div className={cx("anc-field", error ? "anc-field--error" : undefined, className)}>
      {label !== undefined && label !== null && (
        <label className="anc-field__label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint !== undefined && hint !== null && !error && <p className="anc-field__hint">{hint}</p>}
      {error !== undefined && error !== null && (
        <p className="anc-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export interface RpgInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

/** Tactile recessed parchment text/number/time/password input with 44px minimum touch height. */
export function RpgInput({ label, hint, error, id, className, fieldClassName, ...rest }: RpgInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const control = (
    <input
      id={inputId}
      className={cx("anc-input", error ? "anc-input--error" : undefined, className)}
      aria-invalid={error ? true : undefined}
      {...rest}
    />
  );
  if (label === undefined && hint === undefined && error === undefined) return control;
  return (
    <RpgField label={label} htmlFor={inputId} hint={hint} error={error} className={fieldClassName}>
      {control}
    </RpgField>
  );
}

export interface RpgSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

/** Tactile recessed parchment select dropdown matching the Daylight Shrine RPG kit. */
export function RpgSelect({ label, hint, error, id, className, fieldClassName, children, ...rest }: RpgSelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const control = (
    <select
      id={selectId}
      className={cx("anc-select", error ? "anc-input--error" : undefined, className)}
      aria-invalid={error ? true : undefined}
      {...rest}
    >
      {children}
    </select>
  );
  if (label === undefined && hint === undefined && error === undefined) return control;
  return (
    <RpgField label={label} htmlFor={selectId} hint={hint} error={error} className={fieldClassName}>
      {control}
    </RpgField>
  );
}

export interface RpgTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  fieldClassName?: string;
}

/** Tactile recessed parchment multi-line textarea (e.g. honesty feed objection reasons & replies). */
export function RpgTextarea({ label, hint, error, id, className, fieldClassName, ...rest }: RpgTextareaProps) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const control = (
    <textarea
      id={textareaId}
      className={cx("anc-textarea", error ? "anc-input--error" : undefined, className)}
      aria-invalid={error ? true : undefined}
      {...rest}
    />
  );
  if (label === undefined && hint === undefined && error === undefined) return control;
  return (
    <RpgField label={label} htmlFor={textareaId} hint={hint} error={error} className={fieldClassName}>
      {control}
    </RpgField>
  );
}
