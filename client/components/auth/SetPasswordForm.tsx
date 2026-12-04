"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { getFieldErrors } from "@/lib/api/errors";
import { applyServerErrors } from "@/lib/auth/formErrors";
import { useSendPasswordCode, useSetUserPassword } from "@/lib/auth/hooks";
import { useErrorMessage } from "@/lib/i18n/useErrorMessage";
import { cn } from "@/lib/utils";
import { setUserPasswordSchema, type SetUserPasswordInput } from "@/zod/auth";
import { FormError } from "./AuthCard";
import { CodeInput } from "./CodeInput";
import { PasswordInput } from "./PasswordInput";

const RESEND_SECONDS = 60;
const CODE_LENGTH = 6;

/**
 * The school super admin setting an account's password (their own too), in two steps:
 * 1. the new password, typed twice; "Change password" sends a 6-digit code to the super
 *    admin's email;
 * 2. that code, and "Confirm" saves the password.
 */
export function SetPasswordForm({
  userId,
  onDone,
  onCancel,
}: {
  userId: string;
  onDone: (result: { self: boolean }) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations("auth.setPassword");
  const tCommon = useTranslations("common");
  const describeError = useErrorMessage();
  const sendCode = useSendPasswordCode();
  const setPassword = useSetUserPassword();
  const [formError, setFormError] = useState<string | null>(null);
  // where the code went; set once it is sent, which moves the form to the code step
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  // seconds until another code may be asked for
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const form = useForm<SetUserPasswordInput>({
    resolver: zodResolver(setUserPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const askForCode = async () => {
    setFormError(null);
    setCodeError(null);
    try {
      const r = await sendCode.mutateAsync(userId);
      setSentTo(r.sentTo);
      setCode("");
      setWait(RESEND_SECONDS);
    } catch (error) {
      setFormError(describeError(error));
    }
  };

  // step 1: the password is checked here, then the code is sent
  const onPassword = form.handleSubmit(askForCode);

  // step 2: the code with the password
  const onConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!/^\d{6}$/.test(code)) return setCodeError(t("codeIncomplete"));
    setCodeError(null);
    try {
      const result = await setPassword.mutateAsync({ userId, newPassword: form.getValues("newPassword"), code });
      onDone(result);
    } catch (error) {
      const fields = getFieldErrors(error);
      if (fields.newPassword) {
        // the server refused the password itself: back to step 1 to change it
        setSentTo(null);
        setFormError(applyServerErrors(error, form.setError, ["newPassword"], describeError));
      } else {
        // a wrong, expired or used-up code (or a lost connection): shown under the boxes
        setCodeError(describeError(error));
      }
    }
  };

  if (sentTo) {
    return (
      <form onSubmit={onConfirm} className="space-y-5" noValidate>
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MailCheck className="size-6" />
          </span>
          <p className="font-medium">{t("codeTitle")}</p>
          <p className="text-sm text-muted-foreground">
            {t.rich("codeSentTo", { email: sentTo, b: (chunk) => <span className="font-medium text-foreground">{chunk}</span> })}
          </p>
        </div>

        <FormError message={formError} />

        <div className="space-y-2">
          <CodeInput
            value={code}
            onChange={(v) => (setCode(v), setCodeError(null))}
            length={CODE_LENGTH}
            invalid={!!codeError}
            disabled={setPassword.isPending}
            autoFocus
            label={(i) => t("codeDigit", { index: i + 1, total: CODE_LENGTH })}
          />
          {codeError && (
            <p role="alert" className="text-center text-sm text-destructive">
              {codeError}
            </p>
          )}
        </div>

        <p className="text-center text-sm text-muted-foreground">
          {t("noCode")}{" "}
          <button
            type="button"
            className={cn("font-medium text-primary underline-offset-4 hover:underline", (wait > 0 || sendCode.isPending) && "pointer-events-none text-muted-foreground")}
            onClick={askForCode}
            disabled={wait > 0 || sendCode.isPending}
          >
            {sendCode.isPending ? t("sending") : wait > 0 ? t("resendIn", { seconds: wait }) : t("resend")}
          </button>
        </p>

        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => (setSentTo(null), setFormError(null))} disabled={setPassword.isPending}>
            <ArrowLeft />
            {t("back")}
          </Button>
          <Button type="submit" className="flex-1" disabled={setPassword.isPending || code.replace(/\s/g, "").length < CODE_LENGTH}>
            {setPassword.isPending ? t("confirming") : t("confirm")}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={onPassword} className="space-y-4" noValidate>
        <FormError message={formError} />

        {(["newPassword", "confirmPassword"] as const).map((name, i) => (
          <FormField
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel required>{t(name)}</FormLabel>
                <FormControl>
                  <PasswordInput autoComplete="new-password" autoFocus={i === 0} {...field} />
                </FormControl>
                {name === "newPassword" && <FormDescription>{t("newHint")}</FormDescription>}
                <FormMessage />
              </FormItem>
            )}
          />
        ))}

        <p className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <KeyRound className="mt-0.5 size-3.5 shrink-0" />
          {t("codeHint")}
        </p>

        <div className="flex justify-end gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={sendCode.isPending}>
              {tCommon("cancel")}
            </Button>
          )}
          <Button type="submit" className={cn(!onCancel && "w-full")} disabled={sendCode.isPending}>
            {sendCode.isPending ? t("sending") : t("submit")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
