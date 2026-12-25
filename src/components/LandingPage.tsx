import { ArrowRight, Camera, Check, PieChart, Utensils, ShieldCheck } from 'lucide-react';
import { FoodImage } from './FoodImage';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onStartDemo: () => void;
  demoLoading: boolean;
  demoError: string | null;
}

const HERO_IMG = '/src/assets/images/hero_healthy_bowl_1798186071484.jpg';
const BREAKFAST_IMG = '/src/assets/images/meal_breakfast_oats_1798186073527.jpg';
const LUNCH_IMG = '/src/assets/images/meal_lunch_salad_1798186073773.jpg';
const DINNER_IMG = '/src/assets/images/meal_dinner_plate_1798186072962.jpg';

export function LandingPage({ onOpenAuth, onStartDemo, demoLoading, demoError }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F6F9F6] text-[#111915]">
      {/* Strict 3-zone top navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#DCE6DC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#143624] whitespace-nowrap shrink-0"
          >
            NutriAI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B5D53]">
            <a href="#features" className="hover:text-[#111915] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#111915] transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#sample-meals" className="hover:text-[#111915] transition-colors whitespace-nowrap shrink-0">
              Meal plans
            </a>
            <a href="#transparency" className="hover:text-[#111915] transition-colors whitespace-nowrap shrink-0">
              Accuracy
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="mx-auto max-w-6xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-medium text-[#15803D] tracking-normal mb-4">
                Personalized nutrition · Food image analysis · Daily tracker
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-[#111915]">
                Understand what you eat with clarity and balance
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#4B5D53]">
                Photograph a plate or log everyday meals to estimate calories, track protein and
                micronutrients, and follow practical diet plans built around your dietary
                preference and daily target.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartDemo}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#C5D4C5] bg-white px-5 py-3 text-sm font-semibold text-[#143624] hover:bg-[#EEF3EE] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {demoLoading ? 'Preparing sample workspace...' : 'Explore sample data'}
                </button>
              </div>
              {demoError && (
                <p className="mt-3 text-sm text-red-700" role="alert">
                  {demoError}
                </p>
              )}
              <p className="mt-4 text-xs text-[#66786E]">
                Sample workspace loads 7 days of labeled demo logs in SQLite. No credit card required.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-[#DCE6DC] bg-white sm:h-96 lg:h-full lg:min-h-[420px]">
                <FoodImage
                  src={HERO_IMG}
                  alt="Balanced fresh nutrition bowl with quinoa, avocado, sweet potato, greens, and edamame"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column quantitative proof strip directly below hero */}
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#DCE6DC] bg-[#DCE6DC] lg:grid-cols-4">
            <div className="bg-white p-5">
              <div className="font-mono text-2xl font-semibold text-[#143624] tabular-nums">38+</div>
              <div className="mt-1 text-xs font-medium text-[#4B5D53]">Reference foods indexed</div>
              <div className="mt-0.5 text-xs text-[#66786E]">USDA &amp; IFCT nutrient profiles</div>
            </div>
            <div className="bg-white p-5">
              <div className="font-mono text-2xl font-semibold text-[#143624] tabular-nums">11</div>
              <div className="mt-1 text-xs font-medium text-[#4B5D53]">Tracked nutrients per meal</div>
              <div className="mt-0.5 text-xs text-[#66786E]">Calories, macros, fiber, minerals</div>
            </div>
            <div className="bg-white p-5">
              <div className="font-mono text-2xl font-semibold text-[#143624] tabular-nums">4</div>
              <div className="mt-1 text-xs font-medium text-[#4B5D53]">Daily meal plan slots</div>
              <div className="mt-0.5 text-xs text-[#66786E]">Breakfast, lunch, snack, dinner</div>
            </div>
            <div className="bg-white p-5">
              <div className="font-mono text-2xl font-semibold text-[#143624] tabular-nums">3</div>
              <div className="mt-1 text-xs font-medium text-[#4B5D53]">Dietary preferences supported</div>
              <div className="mt-0.5 text-xs text-[#66786E]">Vegetarian, vegan, non-vegetarian</div>
            </div>
          </div>
        </section>

        {/* Core Capabilities — Asymmetric Bento Layout */}
        <section id="features" className="border-t border-[#DCE6DC] bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#111915]">
                Core nutrition workflows in one clean workspace
              </h2>
              <p className="mt-3 text-base text-[#4B5D53]">
                Built for everyday eating habits—from quick camera checks to structured weekly trend review.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="md:col-span-2 rounded-2xl border border-[#DCE6DC] bg-[#F6F9F6] p-7">
                <Camera className="h-5 w-5 text-[#15803D]" />
                <h3 className="mt-4 font-display text-xl font-semibold text-[#111915]">
                  01. Visual food recognition with editable estimates
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4B5D53]">
                  Upload a meal photo or capture directly from your device camera. The model identifies
                  visible dishes, reports confidence scores and plausible alternatives, cross-matches
                  against the nutrition database, and lets you correct labels or adjust portion size
                  before logging.
                </p>
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#4B5D53]">
                  <span>Upload or camera capture</span>
                  <span aria-hidden="true">·</span>
                  <span>Per-item breakdown</span>
                  <span aria-hidden="true">·</span>
                  <span>Manual prediction correction</span>
                </div>
              </div>

              <div className="rounded-2xl border border-[#DCE6DC] bg-[#F6F9F6] p-7">
                <PieChart className="h-5 w-5 text-[#15803D]" />
                <h3 className="mt-4 font-display text-xl font-semibold text-[#111915]">
                  02. Nutrient analytics
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5D53]">
                  Compare daily intake against Mifflin-St Jeor calorie targets, macro splits, fiber,
                  vitamin C, iron, calcium, potassium, and sodium using interactive charts.
                </p>
              </div>

              <div className="rounded-2xl border border-[#DCE6DC] bg-[#F6F9F6] p-7">
                <Utensils className="h-5 w-5 text-[#15803D]" />
                <h3 className="mt-4 font-display text-xl font-semibold text-[#111915]">
                  03. Personalized diet plans
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5D53]">
                  Generates breakfast, lunch, evening snack, and dinner schedules tailored to your
                  age, activity level, fitness goal, dietary preference, and allergy restrictions.
                </p>
              </div>

              <div className="md:col-span-2 rounded-2xl border border-[#DCE6DC] bg-[#F6F9F6] p-7">
                <ShieldCheck className="h-5 w-5 text-[#15803D]" />
                <h3 className="mt-4 font-display text-xl font-semibold text-[#111915]">
                  04. Healthier swaps with transparent nutrient deltas
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4B5D53]">
                  Replace high-sugar drinks, refined grains, or fried snacks with practical everyday
                  alternatives—showing exact calorie, protein, fiber, and added-sugar differences side
                  by side so changes stay realistic.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[#DCE6DC] bg-[#F6F9F6] py-16">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#111915]">
              How NutriAI estimates a meal
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-4">
              {[
                { step: '01', title: 'Capture or upload', desc: 'Take a quick plate photo or choose a JPEG, PNG, or WebP image from your library.' },
                { step: '02', title: 'Vision analysis', desc: 'The backend model identifies visible dishes, portion weights, and confidence scores.' },
                { step: '03', title: 'Database lookup', desc: 'Matches detected foods to reference USDA and IFCT nutrient entries for consistent tracking.' },
                { step: '04', title: 'Review and log', desc: 'Adjust the dish name or serving multiplier before saving to your daily food diary.' },
              ].map((item) => (
                <div key={item.step} className="border-t border-[#C5D4C5] pt-4">
                  <div className="font-mono text-xs font-medium text-[#15803D]">{item.step}</div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#111915]">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4B5D53]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Sample Meals Showcase */}
        <section id="sample-meals" className="border-t border-[#DCE6DC] bg-white py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-[#111915]">
                  Practical meals for everyday goals
                </h2>
                <p className="mt-2 text-base text-[#4B5D53]">
                  Balanced Indian and global options indexed with macros and key micronutrients.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] hover:text-[#166534] cursor-pointer whitespace-nowrap shrink-0"
              >
                Open sample planner
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  img: BREAKFAST_IMG,
                  slot: 'Breakfast',
                  title: 'Oatmeal with berries and chia',
                  meta: '340 kcal · 13.5 g protein · 8.5 g fiber',
                  alt: 'Creamy oatmeal bowl topped with blueberries, strawberries, chia seeds, almonds, and Greek yogurt',
                },
                {
                  img: LUNCH_IMG,
                  slot: 'Lunch',
                  title: 'Quinoa chickpea harvest bowl',
                  meta: '445 kcal · 17.5 g protein · 11.4 g fiber',
                  alt: 'Overhead photo of quinoa bowl with roasted chickpeas, kale, cucumber, avocado, and herb dressing',
                },
                {
                  img: DINNER_IMG,
                  slot: 'Dinner',
                  title: 'Herb-roasted paneer and greens',
                  meta: '365 kcal · 23.0 g protein · 410 mg calcium',
                  alt: 'Balanced dinner plate with herb-roasted paneer, grilled vegetables, broccolini, and sweet potato',
                },
              ].map((card) => (
                <article
                  key={card.title}
                  className="overflow-hidden rounded-2xl border border-[#DCE6DC] bg-[#F6F9F6]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-white">
                    <FoodImage src={card.img} alt={card.alt} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-5">
                    <div className="text-xs font-medium text-[#15803D]">{card.slot}</div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-[#111915]">{card.title}</h3>
                    <p className="mt-1.5 font-mono text-xs text-[#4B5D53] tabular-nums">{card.meta}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Scientific Transparency Note */}
        <section id="transparency" className="border-t border-[#DCE6DC] bg-[#F6F9F6] py-16">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-8 rounded-2xl border border-[#DCE6DC] bg-white p-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#111915]">
                  Honest distinction between visual estimates and reference data
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#4B5D53]">
                  A single photograph cannot measure exact gram weights, added cooking oils, hidden
                  sugar, or sodium. NutriAI clearly labels visual recognition outputs as model
                  estimates alongside reference nutrition profiles so you remain in full control of
                  your diary.
                </p>
              </div>
              <div className="space-y-3 lg:col-span-5">
                {[
                  'Confidence scores shown for every prediction',
                  'One-click correction and portion multiplier editing',
                  'All energy targets use the Mifflin-St Jeor equation',
                  'General wellness guidance, not medical diagnosis',
                ].map((line) => (
                  <div key={line} className="flex items-start gap-2.5 text-sm text-[#143624]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DCE6DC] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center">
          <div>
            <span className="font-display text-base font-bold text-[#143624]">NutriAI</span>
            <span className="mx-2 text-[#C5D4C5]" aria-hidden="true">·</span>
            <span className="text-xs text-[#66786E]">Personalized Diet &amp; Healthy Eating Assistant</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-[#4B5D53]">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#111915] cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="hover:text-[#111915] cursor-pointer"
            >
              Create account
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="hover:text-[#111915] cursor-pointer"
            >
              Sample workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
