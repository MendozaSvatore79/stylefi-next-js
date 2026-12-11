"use client";

import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";

import { useLanguage } from "@/lib/language-context";

type AccountType = "cliente" | "negocio";

type PlatformOnboardingModalProps = {
  accountType: AccountType;
  onClose: () => void;
};

export default function PlatformOnboardingModal({ accountType, onClose }: PlatformOnboardingModalProps) {
  const isClient = accountType === "cliente";
  const [currentStep, setCurrentStep] = useState(0);
  const { t } = useLanguage();

  const steps = isClient
    ? [
        { title: t("onboarding.client.step1.title"), description: t("onboarding.client.step1.desc") },
        { title: t("onboarding.client.step2.title"), description: t("onboarding.client.step2.desc") },
        { title: t("onboarding.client.step3.title"), description: t("onboarding.client.step3.desc") },
        { title: t("onboarding.client.step4.title"), description: t("onboarding.client.step4.desc") },
      ]
    : [
        { title: t("onboarding.business.step1.title"), description: t("onboarding.business.step1.desc") },
        { title: t("onboarding.business.step2.title"), description: t("onboarding.business.step2.desc") },
        { title: t("onboarding.business.step3.title"), description: t("onboarding.business.step3.desc") },
        { title: t("onboarding.business.step4.title"), description: t("onboarding.business.step4.desc") },
        { title: t("onboarding.business.step5.title"), description: t("onboarding.business.step5.desc"), ctaHref: "/dashboard/negocio/pagos" },
      ];

  const step = steps[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === steps.length - 1;
  const progress = ((currentStep + 1) / steps.length) * 100;

  const goNext = () => {
    if (isLastStep) {
      onClose();
      return;
    }
    setCurrentStep((value) => value + 1);
  };

  const goBack = () => {
    if (isFirstStep) return;
    setCurrentStep((value) => value - 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 px-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="enter-soft w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.12)] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#b45309]">{t("onboarding.header")}</p>
            <h2 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-zinc-900">
              {isClient ? t("onboarding.title.client") : t("onboarding.title.business")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("onboarding.skip")}
            className="inline-flex size-8 items-center justify-center rounded-lg text-zinc-400 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="size-4" strokeWidth={1.5} />
          </button>
        </div>

        <p className="mt-2 text-sm leading-6 text-zinc-600">
          {isClient ? t("onboarding.subtitle.client") : t("onboarding.subtitle.business")}
        </p>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-mono text-zinc-500 tabular-nums">
              {t("onboarding.step")} {currentStep + 1} {t("onboarding.of")} {steps.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="font-medium text-zinc-500 transition-colors duration-150 hover:text-zinc-900"
            >
              {t("onboarding.skip")}
            </button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-[#b45309] transition-[transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-left"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
          <p className="text-sm font-medium text-zinc-900">
            <span className="mr-2 font-mono text-xs text-[#b45309] tabular-nums">0{currentStep + 1}</span>
            {step.title}
          </p>
          <p className="mt-1.5 text-sm leading-6 text-zinc-600">{step.description}</p>
          {"ctaHref" in step && step.ctaHref ? (
            <Link
              href={step.ctaHref}
              onClick={onClose}
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
            >
              {t("onboarding.business.goToPayments")}
            </Link>
          ) : null}
        </div>

        <p className="mt-4 text-xs leading-5 text-zinc-500">{t("onboarding.tip")}</p>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={goBack}
            disabled={isFirstStep}
            className="h-10 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("onboarding.previous")}
          </button>
          <button
            type="button"
            onClick={goNext}
            className="h-10 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800 active:scale-[0.98]"
          >
            {isLastStep ? t("onboarding.done") : t("onboarding.next")}
          </button>
        </div>
      </div>
    </div>
  );
}
