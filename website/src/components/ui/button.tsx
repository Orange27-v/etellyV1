import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-semibold transition-[color,background-color,border-color,transform] duration-200 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#2A1650] text-white hover:bg-[#3D2470] shadow-1",
        ink: "bg-[#2A1650] text-white hover:bg-[#3D2470] shadow-1",
        secondary: "bg-surface text-ink border border-line hover:bg-surface-2 shadow-1",
        outline: "border border-line bg-transparent text-ink hover:bg-surface-2",
        ghost: "text-ink-2 hover:bg-surface-2 hover:text-ink",
        destructive: "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
      },
      size: {
        default: "h-10 px-5",
        sm: "h-9 px-3.5 text-xs",
        xs: "h-7 rounded-lg px-2.5 text-xs",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-9 w-9"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
