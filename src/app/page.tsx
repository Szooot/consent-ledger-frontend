import {
  ArrowRight,
  Ban,
  Building2,
  Eye,
  FileLock2,
  Fingerprint,
  KeyRound,
  ScrollText,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";
import { HeroActions, LiveStats } from "@/components/views/landing-islands";
import { env } from "@/config/env";

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <Fingerprint className="size-5" />,
    title: "Consent is specific",
    text: "It names who may use your data, for what purpose and until when. Nothing is granted by default.",
  },
  {
    icon: <KeyRound className="size-5" />,
    title: "No consent, no access",
    text: "Data is stored encrypted. A company gets the key only while it holds a valid consent.",
  },
  {
    icon: <Eye className="size-5" />,
    title: "Every use leaves a trace",
    text: "Each key release is written to an on-chain audit log that you, auditors and regulators can check.",
  },
  {
    icon: <Ban className="size-5" />,
    title: "Withdrawal really works",
    text: "Revoke a consent and the key service refuses further access. Delete a dataset and its key is destroyed.",
  },
];

const STEPS = [
  { title: "Register", text: "Your file is encrypted in the browser and pinned on IPFS. Only its fingerprint goes on-chain." },
  { title: "Grant", text: "Pick a verified company, a purpose and an expiry date, then sign. The relayer pays the gas." },
  { title: "Audit", text: "The company requests the key; the access is checked and logged on-chain before it's released." },
  { title: "Revoke", text: "Change your mind any time. The history of what was granted and used stays on record." },
];

export default function Home() {
  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="hero-glow relative">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-8 px-4 pt-20 pb-24 text-center sm:px-6 sm:pt-28">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/70 px-4 py-1.5 text-sm text-neutral-2 backdrop-blur transition-colors hover:text-neutral-1"
          >
            <span className="size-2 animate-pulse rounded-full bg-success" />
            Live on {env.chain.name}
            <ArrowRight className="size-3.5" />
          </Link>

          <h1 className="max-w-4xl text-5xl font-semibold tracking-tight text-balance sm:text-7xl">
            Consent for AI training,{" "}
            <span className="bg-gradient-to-r from-accent-1 to-violet-500 bg-clip-text text-transparent">
              you can prove.
            </span>
          </h1>
          <p className="max-w-2xl text-lg text-balance text-neutral-2 sm:text-xl">
            Decide which company may train on your data, for which model and until when. Every
            consent and every use is recorded on a public blockchain, so nobody can rewrite it.
          </p>

          <HeroActions />

          <ConsentPreview />
        </div>
      </section>

      {/* Live stats */}
      <section className="border-y border-line bg-surface-2/50">
        <div className="mx-auto max-w-[1000px] px-4 py-10 sm:px-6">
          <LiveStats />
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-[1200px] space-y-12 px-4 py-24 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-3 text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Proof instead of promises</h2>
          <p className="text-lg text-neutral-2">
            Today proof of consent lives in the company&apos;s own database. Consent Ledger moves it
            somewhere neither side can edit.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="space-y-3 rounded-[24px] bg-surface-2 p-6">
              <div className="flex size-10 items-center justify-center rounded-xl bg-accent-2 text-accent-1">
                {feature.icon}
              </div>
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="text-sm leading-relaxed text-neutral-2">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-[1200px] space-y-12 px-4 pb-24 sm:px-6">
        <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-5xl">How it works</h2>
        <ol className="grid gap-4 md:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative space-y-3 rounded-[24px] border border-line p-6">
              <span className="text-sm font-semibold text-accent-1">0{index + 1}</span>
              <h3 className="text-xl font-semibold">{step.title}</h3>
              <p className="text-sm leading-relaxed text-neutral-2">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Audiences */}
      <section className="mx-auto grid max-w-[1200px] gap-4 px-4 sm:px-6 md:grid-cols-2">
        <AudienceCard
          icon={<User className="size-6" />}
          title="For data owners"
          text="Stay pseudonymous — your wallet is your identity. Register data, grant and revoke consents, and see exactly who used what. You never pay gas."
          href="/datasets"
          cta="Manage your data"
        />
        <AudienceCard
          icon={<Building2 className="size-6" />}
          title="For AI companies"
          text="Get a verifiable legal basis for every record you train on, with an audit trail that satisfies GDPR and the EU AI Act documentation duties."
          href="/access"
          cta="Request access"
        />
      </section>
    </div>
  );
}

function AudienceCard({
  icon,
  title,
  text,
  href,
  cta,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  href: string;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-5 rounded-[28px] bg-surface-2 p-8 transition-colors hover:bg-surface-3"
    >
      <div className="flex size-12 items-center justify-center rounded-2xl bg-surface-1 text-accent-1">{icon}</div>
      <div className="space-y-2">
        <h3 className="text-2xl font-semibold">{title}</h3>
        <p className="text-neutral-2">{text}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 font-semibold text-accent-1">
        {cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

/** Illustration of what a consent record holds (not live data). */
function ConsentPreview() {
  return (
    <div className="relative mt-6 w-full max-w-md" aria-hidden>
      <div className="absolute -inset-6 rounded-[40px] bg-accent-1/10 blur-3xl" />
      <div className="relative space-y-4 rounded-[28px] border border-line bg-surface-1 p-6 text-left shadow-drawer">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-neutral-2">Consent record</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success-2 px-2.5 py-0.5 text-xs font-semibold text-success">
            <span className="size-1.5 rounded-full bg-current" /> Valid
          </span>
        </div>
        <div className="space-y-3 text-sm">
          <PreviewRow icon={<FileLock2 className="size-4" />} label="Dataset" value="🩺 Medical records" />
          <PreviewRow icon={<Building2 className="size-4" />} label="Recipient" value="A verified AI company" />
          <PreviewRow icon={<ScrollText className="size-4" />} label="Purpose" value="“Train model X v1”" />
          <PreviewRow icon={<ShieldCheck className="size-4" />} label="Until" value="a date you choose" />
        </div>
        <div className="rounded-2xl bg-surface-2 px-4 py-3 text-xs text-neutral-2">
          Signed in your wallet · stored on {env.chain.name} · every use logged
        </div>
      </div>
    </div>
  );
}

function PreviewRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-8 items-center justify-center rounded-xl bg-surface-2 text-neutral-2">{icon}</span>
      <span className="text-neutral-2">{label}</span>
      <span className="ml-auto font-medium">{value}</span>
    </div>
  );
}
