"use client";

import { Film, Trash2, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { useRemoveHeroVideo, useUploadHeroVideo } from "@/lib/school/settings";

// the server's size limit; the length is only checked here
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SECONDS = 20;

/** The video's length in seconds; rejects when this browser can't read the file. */
const durationOf = (file: File) =>
  new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = () => URL.revokeObjectURL(url);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      done();
      resolve(video.duration);
    };
    video.onerror = () => {
      done();
      reject(new Error("unreadable"));
    };
    video.src = url;
  });

/** The video behind the top of the public homepage. */
export function HeroVideoField({ video }: { video: string | null }) {
  const t = useTranslations("school.settings.about");
  const describeError = useErrorMessage();
  const upload = useUploadHeroVideo();
  const remove = useRemoveHeroVideo();
  const fileInput = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState(0);
  const busy = upload.isPending || remove.isPending;

  const pick = async (file: File) => {
    if (file.type !== "video/mp4") return toast.error(t("heroVideoType"));
    if (file.size > MAX_BYTES) return toast.error(t("heroVideoTooBig"));
    const seconds = await durationOf(file).catch(() => null);
    if (seconds === null) return toast.error(t("heroVideoType"));
    // half a second's grace: a "20 second" export is often a few frames longer
    if (seconds > MAX_SECONDS + 0.5) return toast.error(t("heroVideoTooLong"));
    setPercent(0);
    upload.mutate(
      { file, onProgress: setPercent },
      { onSuccess: () => toast.success(t("heroVideoSaved")), onError: (e) => toast.error(describeError(e)) },
    );
  };

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted sm:w-48">
        {video ? (
          <video key={video} src={video} controls playsInline preload="metadata" className="size-full object-cover" />
        ) : (
          <Film className="size-6 text-muted-foreground/60" />
        )}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{t("heroVideo")}</p>
        <p className="text-xs text-muted-foreground">{t("heroVideoHint")}</p>
        <input
          ref={fileInput}
          type="file"
          accept="video/mp4"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pick(file);
          }}
        />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()} disabled={busy}>
            <Upload /> {upload.isPending ? `${t("uploading")} ${percent}%` : video ? t("heroVideoChange") : t("heroVideoAdd")}
          </Button>
          {video && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => remove.mutate(undefined, { onSuccess: () => toast.success(t("heroVideoRemoved")), onError: (e) => toast.error(describeError(e)) })}
              disabled={busy}
              className="text-destructive hover:text-destructive"
            >
              <Trash2 /> {t("heroVideoRemove")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
