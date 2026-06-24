import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera, Video, Film, Sparkles, Sliders, Focus, Wand2, Share2,
  Settings, Zap, Aperture, Check, Play, Image as ImageIcon, Download
} from "lucide-react";
import previewMountain from "@/assets/preview-mountain.jpg";
import filterHollywood from "@/assets/filter-hollywood.jpg";
import filterNetflix from "@/assets/filter-netflix.jpg";
import filterTeal from "@/assets/filter-teal.jpg";
import filterDark from "@/assets/filter-dark.jpg";
import filterVintage from "@/assets/filter-vintage.jpg";
import filterBw from "@/assets/filter-bw.jpg";
import filterKodak from "@/assets/filter-kodak.jpg";
import filterDocumentary from "@/assets/filter-documentary.jpg";
import featureRoad from "@/assets/feature-road.jpg";
import featureMotion from "@/assets/feature-motion.jpg";
import featureTimelapse from "@/assets/feature-timelapse.jpg";
import featurePortrait from "@/assets/feature-portrait.jpg";
import featureReels from "@/assets/feature-reels.jpg";
import featureScene from "@/assets/feature-scene.jpg";
import featurePeaking from "@/assets/feature-peaking.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CineAI Camera Pro — كاميرا سينمائية احترافية بالذكاء الاصطناعي" },
      { name: "description", content: "تطبيق كاميرا سينمائية احترافي بالذكاء الاصطناعي — فلاتر هوليوود، تصوير 4K، Slow Motion، Time Lapse، وإنشاء ريلز تلقائياً." },
      { property: "og:title", content: "CineAI Camera Pro" },
      { property: "og:description", content: "Experience Cinema In Your Pocket" },
    ],
  }),
  component: Index,
});

const filters = [
  { name: "Hollywood", img: filterHollywood, active: true },
  { name: "Netflix", img: filterNetflix },
  { name: "Teal & Orange", img: filterTeal },
  { name: "Dark Cinema", img: filterDark },
  { name: "Vintage Film", img: filterVintage },
  { name: "Black & White", img: filterBw },
  { name: "Kodak Film", img: filterKodak },
  { name: "Documentary", img: filterDocumentary },
];

const mainFeatures = [
  { icon: Film, text: "فلاتر سينمائية احترافية" },
  { icon: Video, text: "تصوير فيديو 4K احترافي", badge: "4K" },
  { icon: Zap, text: "حركة بطيئة • تايم لابس • هايبر لابس" },
  { icon: Sliders, text: "تحكم يدوي كامل" },
  { icon: Focus, text: "تتبع التركيز والعزل السينمائي" },
  { icon: Sparkles, text: "تحسين بالذكاء الاصطناعي", badge: "AI" },
  { icon: Wand2, text: "إنشاء ريلز تلقائياً" },
];

function Index() {
  return (
    <div className="min-h-screen text-foreground">
      {/* HERO */}
      <section className="relative mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr_0.9fr] lg:gap-6">
          {/* Brand + Features card */}
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl glass-card shadow-gold">
                <Camera className="h-8 w-8 text-primary" strokeWidth={2.2} />
              </div>
              <div>
                <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
                  <span className="text-gradient-gold">CineAI</span>
                  <br />
                  <span className="text-foreground">Camera Pro</span>
                </h1>
              </div>
            </div>
            <p className="text-base text-muted-foreground sm:text-lg">
              كاميرا سينمائية احترافية بالذكاء الاصطناعي
            </p>

            <div className="glass-card rounded-2xl p-5">
              <h2 className="mb-4 text-lg font-bold text-foreground">المميزات الرئيسية</h2>
              <ul className="space-y-2.5">
                {mainFeatures.map((f) => (
                  <li key={f.text} className="flex items-center gap-3 rounded-xl bg-surface/60 px-3 py-2.5">
                    {f.badge ? (
                      <span className="grid h-8 w-8 place-items-center rounded-md border border-primary/40 text-[10px] font-bold text-primary">
                        {f.badge}
                      </span>
                    ) : (
                      <span className="grid h-8 w-8 place-items-center rounded-md bg-surface-elevated text-primary">
                        <f.icon className="h-4 w-4" />
                      </span>
                    )}
                    <span className="text-sm text-foreground">{f.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Phone mockup */}
          <PhoneMockup />

          {/* Filters list */}
          <div className="glass-card rounded-2xl p-4">
            <h2 className="mb-3 text-end text-lg font-bold">فلاتر سينمائية</h2>
            <div className="space-y-2">
              {filters.map((f) => (
                <div
                  key={f.name}
                  className={`relative flex items-center gap-3 overflow-hidden rounded-xl border p-1.5 transition ${
                    f.active ? "border-primary shadow-gold" : "border-border/40 hover:border-primary/40"
                  }`}
                >
                  <img
                    src={f.img}
                    alt={f.name}
                    loading="lazy"
                    width={512}
                    height={512}
                    className="h-12 w-20 rounded-lg object-cover"
                  />
                  <span className="flex-1 text-sm font-medium">{f.name}</span>
                  {f.active && (
                    <Check className="ml-2 h-5 w-5 text-primary" strokeWidth={3} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Feature showcase strip */}
      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ShowcaseCard title="تصوير احترافي" img={featureRoad}>
            <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 backdrop-blur">
              <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
              <span className="text-xs font-bold">REC</span>
            </div>
            <ChipRow chips={["4K", "60FPS", "HDR", "ON"]} />
          </ShowcaseCard>
          <ShowcaseCard title="حركة بطيئة (Slow Motion)" img={featureMotion}>
            <ChipRow chips={["1x", "2x", "4x", "8x"]} active="4x" />
          </ShowcaseCard>
          <ShowcaseCard title="تايم لابس (Time Lapse)" img={featureTimelapse}>
            <ChipRow chips={["5x", "10x", "20x", "50x"]} active="10x" />
          </ShowcaseCard>
          <ShowcaseCard title="عزل سينمائي" img={featurePortrait}>
            <div className="absolute inset-6 rounded-2xl border-2 border-white/70" style={{
              clipPath: "polygon(0 0, 30% 0, 30% 8%, 0 8%, 0 0, 0 100%, 30% 100%, 30% 92%, 0 92%, 100% 92%, 100% 100%, 70% 100%, 70% 92%, 100% 92%, 100% 0, 70% 0, 70% 8%, 100% 8%)"
            }} />
          </ShowcaseCard>
        </div>
      </section>

      {/* Pro controls row */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-5">
          <ProControlsCard />
          <HistogramCard />
          <FocusPeakingCard img={featurePeaking} />
          <AiSceneCard img={featureScene} />
          <InstantReelsCard img={featureReels} />
        </div>
      </section>

      {/* PWA + CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <div className="glass-card rounded-2xl p-6">
            <h3 className="mb-6 text-end text-xl font-bold">تثبيت التطبيق (PWA)</h3>
            <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { n: 1, t: "افتح التطبيق في المتصفح", icon: ImageIcon },
                { n: 2, t: "اضغط على مشاركة", icon: Share2 },
                { n: 3, t: 'اختر "إضافة إلى الشاشة الرئيسية"', icon: Download },
                { n: 4, t: "تم التثبيت بنجاح", icon: Check },
              ].map((s) => (
                <li key={s.n} className="rounded-xl border border-border/40 bg-surface/40 p-4 text-center">
                  <div className="mx-auto mb-3 grid h-9 w-9 place-items-center rounded-full border border-primary text-sm font-bold text-primary">
                    {s.n}
                  </div>
                  <s.icon className="mx-auto mb-3 h-7 w-7 text-primary/80" />
                  <p className="text-xs leading-relaxed text-muted-foreground">{s.t}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="glass-card flex flex-col items-center justify-between gap-6 rounded-2xl p-6 text-center">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-surface-elevated shadow-gold">
                <Camera className="h-8 w-8 text-primary" />
              </div>
              <div className="text-start">
                <p className="text-lg font-bold">CineAI Camera Pro</p>
                <p className="text-sm text-muted-foreground">Experience Cinema in Your Pocket</p>
              </div>
            </div>
            <Link to="/camera" className="block w-full rounded-xl bg-[image:var(--gradient-gold)] py-4 text-center text-base font-bold text-primary-foreground shadow-gold transition hover:opacity-95">
              ابدأ التصوير
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function PhoneMockup() {
  return (
    <div className="mx-auto w-full max-w-[340px]">
      <div className="relative aspect-[9/19] rounded-[3rem] border-[10px] border-neutral-900 bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
        {/* Notch */}
        <div className="absolute left-1/2 top-2 z-20 h-7 w-28 -translate-x-1/2 rounded-full bg-black" />
        <div className="absolute left-1/2 top-3.5 z-30 h-2 w-2 -translate-x-1/2 rounded-full bg-emerald-500/70" />

        {/* Screen */}
        <div className="absolute inset-0 overflow-hidden rounded-[2.3rem]">
          <img
            src={previewMountain}
            alt="معاينة الكاميرا"
            loading="lazy"
            width={1024}
            height={1024}
            className="absolute inset-0 h-full w-full object-cover"
          />
          {/* Top bar */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent px-4 pb-6 pt-10 text-white" dir="ltr">
            <Settings className="h-4 w-4" />
            <span className="text-xs font-semibold">4K</span>
            <span className="text-xs font-semibold">60FPS</span>
            <span className="text-center text-[10px] font-bold leading-tight">HDR<br/>ON</span>
            <span className="text-xs">ON</span>
            <Aperture className="h-4 w-4" />
          </div>

          {/* Right side controls */}
          <div className="absolute right-2 top-1/4 flex flex-col gap-2 text-white" dir="ltr">
            {[
              ["ISO", "200"], ["", "1/60"], ["WB", "5600K"], ["", "AF-C"],
            ].map(([k, v], i) => (
              <div key={i} className="rounded-md bg-black/40 px-2 py-1 text-center backdrop-blur">
                {k && <div className="text-[8px] font-bold text-primary">{k}</div>}
                <div className="text-[10px] font-semibold">{v}</div>
              </div>
            ))}
          </div>

          {/* Histogram */}
          <div className="absolute bottom-32 left-3 right-3 flex gap-2">
            <div className="h-12 flex-1 rounded-md bg-black/50 backdrop-blur" />
            <div className="h-12 flex-1 rounded-md bg-black/50 backdrop-blur" />
          </div>

          {/* Zoom */}
          <div className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-black/60 px-2 py-1 backdrop-blur" dir="ltr">
            {["0.5", "1x", "2", "3"].map((z) => (
              <span key={z} className={`grid h-6 min-w-6 place-items-center rounded-full px-2 text-[10px] font-bold ${z === "1x" ? "bg-white text-black" : "text-white"}`}>
                {z}
              </span>
            ))}
          </div>

          {/* Mode tabs */}
          <div className="absolute bottom-14 left-0 right-0 flex justify-center gap-5 text-[10px] font-bold tracking-wider text-white/70" dir="ltr">
            <span>PHOTO</span>
            <span className="text-primary">VIDEO</span>
            <span>CINEMATIC</span>
            <span>PRO</span>
          </div>

          {/* Shutter */}
          <div className="absolute bottom-3 left-0 right-0 flex items-center justify-between px-6">
            <div className="h-10 w-10 overflow-hidden rounded-lg border border-white/40">
              <img src={previewMountain} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="grid h-14 w-14 place-items-center rounded-full border-4 border-white">
              <div className="h-10 w-10 rounded-full bg-destructive" />
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-full border border-white/40 text-white">
              <Camera className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShowcaseCard({ title, img, children }: { title: string; img: string; children?: React.ReactNode }) {
  return (
    <div className="glass-card overflow-hidden rounded-2xl">
      <div className="px-4 py-3 text-end text-sm font-bold">{title}</div>
      <div className="relative aspect-[3/4] overflow-hidden">
        <img src={img} alt={title} loading="lazy" className="h-full w-full object-cover" />
        {children}
      </div>
    </div>
  );
}

function ChipRow({ chips, active }: { chips: string[]; active?: string }) {
  return (
    <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-1.5" dir="ltr">
      {chips.map((c) => (
        <span
          key={c}
          className={`rounded-md px-2.5 py-1 text-[10px] font-bold backdrop-blur ${
            (active ?? chips[0]) === c ? "bg-primary text-primary-foreground" : "bg-black/60 text-white"
          }`}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

function ProControlsCard() {
  const rows = [
    { k: "ISO", v: "200", p: 30 },
    { k: "Shutter", v: "1/60", p: 50 },
    { k: "WB", v: "5600K", p: 60 },
    { k: "Focus", v: "AF-C", p: 70 },
    { k: "EV", v: "0.0", p: 50 },
  ];
  return (
    <div className="glass-card rounded-2xl p-4">
      <h4 className="mb-4 text-end text-sm font-bold">تحكم يدوي كامل</h4>
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.k} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 text-xs" dir="ltr">
            <span className="w-14 text-muted-foreground">{r.k}</span>
            <div className="relative h-1 rounded-full bg-surface-elevated">
              <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${r.p}%` }} />
              <div className="absolute -top-1 h-3 w-3 -translate-x-1/2 rounded-full bg-primary shadow-gold" style={{ left: `${r.p}%` }} />
            </div>
            <span className="w-12 text-end font-semibold">{r.v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function HistogramCard() {
  return (
    <div className="glass-card rounded-2xl p-4">
      <h4 className="mb-4 text-center text-sm font-bold">Histogram</h4>
      <div className="relative h-40">
        <svg viewBox="0 0 100 60" className="h-full w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="rg" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#ef4444" stopOpacity="0.9" /><stop offset="1" stopColor="#ef4444" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="gg" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#22c55e" stopOpacity="0.9" /><stop offset="1" stopColor="#22c55e" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="bg" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3b82f6" stopOpacity="0.9" /><stop offset="1" stopColor="#3b82f6" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path d="M0,60 L0,40 C10,38 20,20 30,8 C40,20 50,30 60,42 C70,50 80,55 90,58 L100,60 Z" fill="url(#rg)" />
          <path d="M0,60 L0,45 C15,40 25,25 35,12 C45,22 55,32 65,44 C75,52 85,56 100,60 Z" fill="url(#gg)" />
          <path d="M0,60 L0,50 C20,42 30,30 40,18 C50,28 60,36 70,46 C80,54 90,58 100,60 Z" fill="url(#bg)" />
        </svg>
      </div>
      <div className="mt-2 flex justify-around text-[10px] font-bold">
        <span className="text-red-500">R</span><span className="text-green-500">G</span><span className="text-blue-500">B</span>
      </div>
    </div>
  );
}

function FocusPeakingCard({ img }: { img: string }) {
  return (
    <div className="glass-card overflow-hidden rounded-2xl">
      <h4 className="px-4 py-3 text-center text-sm font-bold">Focus Peaking</h4>
      <div className="relative aspect-square">
        <img src={img} alt="" loading="lazy" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,transparent_30%,rgba(0,0,0,0.5))]" />
      </div>
    </div>
  );
}

function AiSceneCard({ img }: { img: string }) {
  return (
    <div className="glass-card overflow-hidden rounded-2xl p-3">
      <h4 className="mb-2 text-center text-sm font-bold">AI Scene Detection</h4>
      <p className="mb-2 text-end text-xs text-muted-foreground">غروب الشمس</p>
      <div className="overflow-hidden rounded-xl">
        <img src={img} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
      </div>
      <div className="my-3 flex justify-around">
        {[ImageIcon, Camera, Video, Film].map((I, i) => (
          <I key={i} className="h-4 w-4 text-muted-foreground" />
        ))}
      </div>
      <button className="w-full rounded-lg bg-[image:var(--gradient-gold)] py-2 text-xs font-bold text-primary-foreground">
        أفضل الإعدادات
      </button>
    </div>
  );
}

function InstantReelsCard({ img }: { img: string }) {
  return (
    <div className="glass-card overflow-hidden rounded-2xl p-3">
      <h4 className="mb-2 text-center text-sm font-bold">Instant Reels</h4>
      <div className="relative overflow-hidden rounded-xl">
        <img src={img} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover" />
        <button className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-black">
          <Play className="h-4 w-4 fill-current" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground">جار إنشاء الريلز...</span>
        <span className="font-bold text-primary">88%</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-elevated">
        <div className="h-full w-[88%] rounded-full bg-[image:var(--gradient-gold)]" />
      </div>
    </div>
  );
}
