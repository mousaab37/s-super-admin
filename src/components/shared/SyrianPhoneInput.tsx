import React, { useId } from "react";
import { cn, toLatinDigits } from "../../lib/utils";

interface SyrianPhoneInputProps {
  label?: string;
  value?: string;
  onChange?: (fullPhone: string, localDigits: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  helperText?: string;
  className?: string;
  id?: string;
}

/**
 * Extracts pure Syrian local digits (removes +963, 00963, 963, leading 0, etc.)
 */
export function extractSyriaLocalDigits(phone?: string): string {
  if (!phone) return "";
  let p = toLatinDigits(phone).trim();
  p = p.replace(/^(\+963|00963|963|\+218|00218|218)/, "");
  p = p.replace(/\D/g, "");
  if (p.startsWith("0")) {
    p = p.substring(1);
  }
  return p.slice(0, 9);
}

/**
 * SyrianPhoneInput component
 * Pre-types and locks the Syrian international code (+963) with the Syrian flag.
 * The admin CANNOT edit or remove the +963 prefix.
 * Only the local 9 digits can be entered.
 */
export const SyrianPhoneInput: React.FC<SyrianPhoneInputProps> = ({
  label,
  value = "",
  onChange,
  placeholder = "9X XXX XXXX",
  disabled = false,
  required = false,
  error,
  helperText,
  className,
  id,
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;

  const localDigits = extractSyriaLocalDigits(value);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only accept numeric digits
    let cleaned = toLatinDigits(e.target.value).replace(/\D/g, "");
    if (cleaned.startsWith("0")) {
      cleaned = cleaned.substring(1);
    }
    const finalDigits = cleaned.slice(0, 9);
    const fullPhone = finalDigits ? `+963${finalDigits}` : "";
    onChange?.(fullPhone, finalDigits);
  };

  return (
    <div className={cn("space-y-1.5 w-full min-w-0 max-w-full", className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold leading-normal block mb-1.5 text-foreground truncate"
        >
          {label} {required && <span className="text-destructive">*</span>}
        </label>
      )}

      <div
        className={cn(
          "flex items-center rounded-lg border border-input bg-background overflow-hidden transition-colors focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary w-full min-w-0 max-w-full",
          error ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/20" : "",
          disabled ? "opacity-60 cursor-not-allowed bg-muted/40" : ""
        )}
        dir="ltr"
      >
        {/* Pre-typed, unchangeable Syrian international code badge */}
        <div className="px-3 py-2 text-xs font-mono font-bold bg-muted/70 text-foreground border-r border-input select-none shrink-0 flex items-center gap-1.5 cursor-default">
          <span className="text-sm">🇸🇾</span>
          <span>+963</span>
        </div>

        {/* Local phone number input */}
        <input
          id={inputId}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={9}
          placeholder={placeholder}
          value={localDigits}
          onChange={handleInputChange}
          disabled={disabled}
          required={required}
          className="w-full min-w-0 bg-transparent px-3 py-2 text-xs font-mono text-start focus:outline-none placeholder:text-muted-foreground text-foreground"
        />
      </div>

      {error ? (
        <p className="text-destructive text-xs mt-1 font-medium">{error}</p>
      ) : helperText ? (
        <p className="text-muted-foreground text-xs mt-1">{helperText}</p>
      ) : null}
    </div>
  );
};
