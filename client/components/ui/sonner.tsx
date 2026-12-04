"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/*
 * The app's toasts, all drawn here: a white card with a stripe of the kind's colour down its left
 * edge (green done, red failed, amber a warning, the school's accent for news), the icon in a
 * circle of that colour's tint, the message bold with any second line quieter under it, a close
 * button, and a thin bar along the foot running down the time it stays (paused while pointed at).
 * The colours and the bar are in globals.css ([data-sonner-toast]).
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon />,
        info: <InfoIcon />,
        warning: <TriangleAlertIcon />,
        error: <OctagonXIcon />,
        loading: <Loader2Icon className="animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "toast-card relative flex w-(--width) items-start gap-3 overflow-hidden rounded-[14px] bg-popover py-3 pr-10 pl-4 text-popover-foreground shadow-[0_12px_30px_-14px_rgb(15_23_42/0.35),0_0_0_1px_rgb(15_23_42/0.05)] dark:shadow-[0_12px_30px_-14px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.08)]",
          icon: "grid! size-9! shrink-0 place-items-center rounded-full bg-(--toast-soft) text-(--toast-c) [&_svg]:size-[19px]",
          content: "min-w-0 flex-1 self-center py-0.5",
          title: "text-[15px] leading-snug font-semibold",
          description: "mt-0.5 text-sm leading-snug text-muted-foreground",
          closeButton:
            "absolute! top-2.5! right-2.5! left-auto! grid size-6 translate-0! place-items-center rounded-md border-0! bg-transparent! text-muted-foreground transition-colors hover:bg-muted! hover:text-foreground [&_svg]:size-3.5",
          actionButton: "ml-auto shrink-0 self-center rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-primary-foreground",
          cancelButton: "shrink-0 self-center rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
