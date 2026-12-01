import { Loader2 } from "lucide-react";
import Link from "next/link";
import { type ComponentProps, forwardRef } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "accent-soft" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-accent-1 text-white hover:bg-accent-1-hover",
  "accent-soft": "bg-accent-2 text-accent-1 hover:bg-accent-2-hover",
  secondary: "bg-surface-3 text-neutral-1 hover:bg-surface-3-hover",
  ghost: "text-neutral-2 hover:bg-surface-3 hover:text-neutral-1",
  danger: "bg-critical-2 text-critical hover:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm rounded-full gap-1.5",
  md: "h-10 px-4 text-[15px] rounded-full gap-2",
  lg: "h-14 px-6 text-lg rounded-[20px] gap-2 w-full",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
}) {
  return cn(
    "inline-flex items-center justify-center font-semibold whitespace-nowrap transition-[background,color,filter,transform] duration-150 select-none",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-accent-1/50",
    variants[variant],
    sizes[size],
    className,
  );
}

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, loading, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}

export function IconButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-full text-neutral-2 transition-colors hover:bg-surface-3 hover:text-neutral-1 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
