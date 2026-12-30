import {
  MapPin,
  Building2,
  CalendarClock,
  ArrowRight,
  Clock,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import Button from "./ui/Button.jsx";
import Card from "./ui/Card.jsx";

const categories = [
  {
    title: "Stays",
    description:
      "Nearby hotels and hostels from OpenStreetMap around your confirmed venue.",
    image: "/images/stays.jpg",
  },
  {
    title: "Food",
    description:
      "Simple meal timing built around your dietary preference and schedule.",
    image: "/images/food.jpg",
  },
  {
    title: "Getting around",
    description:
      "Built-in travel buffers so you reach your interview or exam 45 minutes early.",
    image: "/images/getting-around.jpg",
  },
];

const steps = [
  {
    number: "1",
    icon: MapPin,
    title: "Enter your city & venue",
    description: "Look up any address and confirm the exact matched location.",
  },
  {
    number: "2",
    icon: Building2,
    title: "Browse nearby stays",
    description: "See hotels and hostels around your venue with clear distances.",
  },
  {
    number: "3",
    icon: CalendarClock,
    title: "Follow your day plan",
    description:
      "Get a timed itinerary that keeps you calm and on schedule—and re-plans anytime.",
  },
];

const exampleTimeline = [
  {
    time: "07:30",
    title: "Check out & morning meal",
    meta: "Dietary preference included",
  },
  {
    time: "08:00",
    title: "Head to the venue",
    meta: "Buffer for city traffic",
  },
  {
    time: "08:45",
    title: "Arrive at venue",
    meta: "45 min early",
    highlight: true,
  },
  {
    time: "09:30",
    title: "Interview / exam starts",
    meta: "Calm and on time",
  },
];

export default function HomePage({ onPlanClick }) {
  return (
    <div className="bg-[#F8FAFC] text-[#0F172A] font-sans">
      {/* Full-width Hero */}
      <section className="relative w-full min-h-[520px] sm:h-[600px] flex items-center bg-slate-900 overflow-hidden">
        <img
          src="/images/hero.jpg"
          alt="Young Indian professional arriving in a modern city"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/55 to-slate-950/15"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1120px] w-full mx-auto px-4 sm:px-6 pt-20 pb-12 sm:py-0 animate-fade-in-up">
          <div className="max-w-xl space-y-5">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-semibold text-white">
              <span
                className="h-2 w-2 rounded-full bg-[#F97316]"
                aria-hidden="true"
              />
              Stay, plan and reach on time
            </p>
            <h1 className="text-[32px] leading-[1.12] sm:text-[52px] sm:leading-[1.08] font-extrabold tracking-tight text-white">
              Any city. One plan.
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed">
              Traveling for an interview, exam, medical visit, work, or trip?
              Find nearby stays and get a clear, timed day plan for any city.
            </p>
            <div className="pt-1">
              <Button
                onClick={onPlanClick}
                className="h-12 sm:h-14 px-8 text-base w-full sm:w-auto"
              >
                Plan my visit
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Problem -> Solution Strip */}
      <section className="max-w-[1120px] mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="flex items-start gap-4 border-slate-200 bg-white">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[#F97316]">
                The problem
              </p>
              <p className="text-sm sm:text-base font-medium text-[#0F172A]">
                Juggling unfamiliar maps, scattered stay tabs, and rushed travel
                before a big interview or exam.
              </p>
            </div>
          </Card>

          <Card className="flex items-start gap-4 border-indigo-200 bg-indigo-50/40">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wide text-[#4F46E5]">
                The solution
              </p>
              <p className="text-sm sm:text-base font-medium text-[#0F172A]">
                One simple plan for any city: real nearby stays and a timed
                schedule that gets you there 45 minutes early.
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* Stays, Food, Getting around */}
      <section
        id="features"
        className="max-w-[1120px] mx-auto px-4 sm:px-6 py-20 space-y-8"
      >
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Everything for your trip in one view
          </h2>
          <p className="text-base text-slate-600">
            Simple, calm planning built around your interview or exam time.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 items-stretch">
          {categories.map((cat) => (
            <Card
              key={cat.title}
              padding="p-0"
              className="group overflow-hidden flex flex-col h-full"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-200">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </div>
              <div className="p-6 space-y-2 flex-1 bg-white">
                <h3 className="text-lg font-bold tracking-tight text-[#0F172A]">
                  {cat.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {cat.description}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="max-w-[1120px] mx-auto px-4 sm:px-6 pb-20 space-y-8"
      >
        <div className="space-y-2 max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            How it works
          </h2>
          <p className="text-base text-slate-600">
            Three simple steps to stay organized and arrive on time.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 items-stretch">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.number} className="space-y-4 flex flex-col h-full">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-[#0F172A]">
                    {step.number}
                  </span>
                  <Icon
                    className="h-4 w-4 text-[#4F46E5]"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1.5 flex-1">
                  <h3 className="text-base font-semibold text-[#0F172A]">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {step.description}
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Sample Plan Timeline labelled "Example" */}
      <section className="max-w-[1120px] mx-auto px-4 sm:px-6 pb-20">
        <Card padding="p-6 sm:p-8" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-[#4F46E5]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0F172A]">
                Sample day timeline
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
              Example
            </span>
          </div>

          <ol className="space-y-5 border-l border-slate-200 pl-5 ml-1.5">
            {exampleTimeline.map((item) => (
              <li key={item.time} className="relative space-y-0.5">
                <span
                  className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                    item.highlight ? "bg-[#F97316]" : "bg-[#4F46E5]"
                  }`}
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm sm:text-base font-semibold text-[#0F172A]">
                    <span className="mr-2 font-bold text-[#4F46E5]">
                      {item.time}
                    </span>
                    {item.title}
                  </p>
                  <span className="text-xs text-slate-500">{item.meta}</span>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </section>

      {/* Simple Footer */}
      <footer className="bg-[#0F172A] text-slate-300">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-1">
            <p className="text-lg font-bold text-white">HelloCity</p>
            <p className="text-sm text-slate-400">
              Stay, plan and reach on time.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Images are AI-generated illustrations. Map &amp; stay data ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-white"
            >
              OpenStreetMap
            </a>{" "}
            contributors.
          </p>
        </div>
      </footer>
    </div>
  );
}
