"use client";

import { ArrowRight, Quote } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/*
 * "Read the full message": under a long message the principal's section shows only its start;
 * this opens the whole of it in a window (the same message the about section's window ends with).
 */
export function PrincipalReadMore({
  className,
  label,
  heading,
  message,
  name,
  title,
}: {
  className: string;
  label: string;
  heading: string;
  message: string;
  name: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
        <ArrowRight aria-hidden className="size-4" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="border-b pb-4 text-left">
            <DialogTitle className="flex items-center gap-2.5 text-xl leading-snug text-navy">
              <Quote aria-hidden className="size-6 shrink-0 fill-site-gold text-site-gold" strokeWidth={0} />
              {heading}
            </DialogTitle>
            <DialogDescription className="sr-only">{heading}</DialogDescription>
          </DialogHeader>
          <blockquote className="text-[17px] leading-relaxed whitespace-pre-line text-foreground/85">{message}</blockquote>
          <p className="font-bold text-navy">
            — {name}
            {name !== title && <span className="block text-sm font-normal text-muted-foreground">{title}</span>}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
