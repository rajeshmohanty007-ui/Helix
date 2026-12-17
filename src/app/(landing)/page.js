"use client";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/landing/Navbar";
import Type from "@/components/landing/Type";
import Footer from "@/components/landing/Footer";
import RegisterForm from "@/components/landing/RegisterForm";
import LoginForm from "@/components/landing/LoginForm";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { useToast } from "@/components/providers/ToastProvider";

const Home = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { showToast } = useToast();
  const [regVisible, setRegVisible] = useState(false);
  const [logVisible, setLogVisible] = useState(false);

  useEffect(() => {
    document.title = "Helix | Collaboration Reimagined";
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const error = params.get("error");
      if (error) {
        if (error === "OAuthCallback" || error === "OAuthSignin") {
          showToast("Google sign in could not be completed. Please try again.", "error");
        } else if (error === "AccessDenied") {
          showToast("Google sign in access was denied.", "error");
        } else {
          showToast(`Authentication error: ${error}`, "error");
        }
        // Clean URL parameter without reloading
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, [showToast]);

  useEffect(() => {
    if (status === "authenticated") {
      router.push("/dashboard");
    }
  }, [status, router]);

  if (status === "authenticated") {
    return <LoadingScreen fullScreen={true} />;
  }

  return (
    <main className="min-h-screen overflow-hidden bg-gradient-to-br from-[#0b1020] via-[#151b3b] to-[#1c2942] text-white">
      <Navbar onReg={()=> setRegVisible(true)} onLog={()=> setLogVisible(true)}/>
      {/* Hero Section */}
      <section className="relative mx-auto grid grid-cols-1 gap-4 mb-4 lg:grid-cols-2 place-items-center min-h-screen max-w-7xl px-6 pt-24 py-auto">
        <div className="absolute left-[-100px] top-[-100px] h-[400px] w-[400px] rounded-full bg-violet-600/20 blur-3xl" />

        {/* Left */}
        <div className="relative z-10 max-w-2xl">
          <div className="mb-6 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm backdrop-blur">
            Collaboration Reimagined
          </div>
          <h1 className="flex flex-col gap-2 md:gap-4">
            <Type as="span" text="Build Together" />
            <Type as="span" text="Learn Faster" delay={1} />
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-gray-300">
            Helix helps creators and developers collaborate, manage projects,
            and organize workflows inside one unified productivity ecosystem.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <button
              type="button"
              className="rounded-2xl bg-violet-600 px-8 py-4 font-semibold transition-all duration-300 hover:scale-105 hover:bg-violet-500 cursor-pointer"
              onClick={() => setRegVisible(true)}
            >
              Start Free
            </button>

            <Link
              href="/about"
              className="rounded-2xl border border-white/20 bg-white/5 px-8 py-4 text-center backdrop-blur transition hover:bg-white/10"
            >
              Watch Demo
            </Link>
          </div>
        </div>

        {/* Right */}
        <div className="relative">
          <div className="absolute inset-0 rounded-[40px] bg-violet-600/20 blur-3xl" />

          <div className="relative w-full max-w-[500px] rounded-[32px] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
            {/* Fake Dashboard */}
            <div className="mb-5 flex items-center gap-2">
              <div className="h-3 w-3 rounded-full bg-red-400"></div>
              <div className="h-3 w-3 rounded-full bg-yellow-400"></div>
              <div className="h-3 w-3 rounded-full bg-green-400"></div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-white/5 py-4 px-8">
                📁 Project Workspace
              </div>

              <div className="rounded-2xl bg-violet-500/20 py-4 px-8">
                ⚡ Live Team Collaboration
              </div>

              <div className="rounded-2xl bg-white/5 py-4 px-8">
                ✅ Smart Task Management
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto grid max-w-7xl gap-8 px-6 pb-20 md:grid-cols-3">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
          <div className="mb-5 text-4xl">⚡</div>

          <h3 className="text-2xl font-bold">Real-Time Collaboration</h3>

          <p className="mt-4 text-gray-300">
            Work together with your team instantly using live updates and shared
            workspaces.
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
          <div className="mb-5 text-4xl">📁</div>

          <h3 className="text-2xl font-bold">Project Management</h3>

          <p className="mt-4 text-gray-300">
            Organize tasks, milestones, files, and workflows in one place.
          </p>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
          <div className="mb-5 text-4xl">🧑‍💻</div>
          <h3 className="text-2xl font-bold">Creator Focused</h3>
          <p className="mt-4 text-gray-300">
            Built specifically for creators, developers, and collaborative
            teams.
          </p>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="mx-auto max-w-7xl px-6 pb-20">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Simple, Transparent Pricing</h2>
          <p className="mt-3 text-gray-300">
            Start collaborating with your team at zero cost.
          </p>
        </div>
        <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-violet-500/40 bg-white/5 p-8 backdrop-blur-xl">
            <span className="inline-block rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-300">
              Starter &amp; Teams
            </span>
            <h3 className="mt-4 text-2xl font-bold">Free</h3>
            <p className="mt-2 text-sm text-gray-300">
              Unlimited personal tasks, project workspaces, real-time chat channels, and calendar scheduling.
            </p>
            <button
              type="button"
              onClick={() => setRegVisible(true)}
              className="mt-6 w-full rounded-xl bg-violet-600 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 cursor-pointer"
            >
              Get Started Free
            </button>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
            <span className="inline-block rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-300">
              Integrations &amp; AI
            </span>
            <h3 className="mt-4 text-2xl font-bold">Included</h3>
            <p className="mt-2 text-sm text-gray-300">
              Two-way Google Calendar synchronization, AI-assisted task breakdowns, and smart daily scheduling.
            </p>
            <Link
              href="/about"
              className="mt-6 block w-full rounded-xl border border-white/20 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Explore Features
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs Section */}
      <section id="faqs" className="mx-auto max-w-4xl px-6 pb-28">
        <h2 className="mb-8 text-center text-3xl font-extrabold sm:text-4xl">
          Frequently Asked Questions
        </h2>
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-bold">How does Google Calendar sync work?</h3>
            <p className="mt-2 text-sm text-gray-300">
              Connect your Google account from the Calendar page or Profile Settings to import and export events bidirectionally.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-bold">Can I collaborate with teammates in real time?</h3>
            <p className="mt-2 text-sm text-gray-300">
              Yes—every project includes shared updates, objectives, role management, and topic-based real-time chat channels.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="text-lg font-bold">How do I use the AI Scheduler?</h3>
            <p className="mt-2 text-sm text-gray-300">
              Add tasks with durations and deadlines in Tasks, then open AI Scheduler on the Calendar page to pack them into your free hours.
            </p>
          </div>
        </div>
      </section>

      {regVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <RegisterForm
            onClose={() => setRegVisible(false)}
            onSwitchToLogin={() => {
              setRegVisible(false);
              setLogVisible(true);
            }}
          />
        </div>
      )}
      {logVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <LoginForm
            onClose={() => setLogVisible(false)}
            onSwitchToRegister={() => {
              setLogVisible(false);
              setRegVisible(true);
            }}
          />
        </div>
      )}
      <Footer />
    </main>
  );
};

export default Home;
