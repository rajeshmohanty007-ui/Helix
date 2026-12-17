"use client";

import React, { useState } from "react";
import Link from "next/link";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import RegisterForm from "@/components/landing/RegisterForm";
import LoginForm from "@/components/landing/LoginForm";

const Navbar = ({ onReg, onLog }) => {
  const [localReg, setLocalReg] = useState(false);
  const [localLog, setLocalLog] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openLogin = () => {
    setMobileMenuOpen(false);
    if (onLog) onLog();
    else setLocalLog(true);
  };

  const openRegister = () => {
    setMobileMenuOpen(false);
    if (onReg) onReg();
    else setLocalReg(true);
  };

  return (
    <>
      <nav className="fixed top-0 z-50 w-full border-b border-white/10 bg-[#0b1020]/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-10">
            <Link href="/">
              <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-3xl font-black text-transparent font-saira cursor-pointer">
                Helix
              </span>
            </Link>
            <div className="hidden md:flex items-center gap-8 text-sm text-gray-300">
              <Link href="/about" className="transition hover:text-white">
                About
              </Link>
              <Link href="/#pricing" className="transition hover:text-white">
                Pricing
              </Link>
              <Link href="/#faqs" className="transition hover:text-white">
                FAQs
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              className="hidden sm:inline-flex rounded-xl border border-white/20 px-5 py-2 text-sm text-white transition hover:bg-white/10 cursor-pointer"
              onClick={openLogin}
            >
              Login
            </button>

            <button
              type="button"
              className="rounded-xl bg-violet-600 px-4 sm:px-5 py-2 text-sm font-semibold text-white transition hover:bg-violet-500 cursor-pointer"
              onClick={openRegister}
            >
              Register
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="md:hidden flex items-center justify-center rounded-xl border border-white/15 p-2 text-gray-200 hover:bg-white/10 transition cursor-pointer"
            >
              {mobileMenuOpen ? <CloseIcon fontSize="small" /> : <MenuIcon fontSize="small" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0b1020]/95 backdrop-blur-xl px-6 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm text-gray-200">
              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 hover:bg-white/10 transition"
              >
                About
              </Link>
              <Link
                href="/#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 hover:bg-white/10 transition"
              >
                Pricing
              </Link>
              <Link
                href="/#faqs"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2 hover:bg-white/10 transition"
              >
                FAQs
              </Link>
            </div>
            <div className="flex gap-2 pt-2 border-t border-white/10 sm:hidden">
              <button
                type="button"
                onClick={openLogin}
                className="flex-1 rounded-xl border border-white/20 px-4 py-2 text-sm text-white hover:bg-white/10 transition cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={openRegister}
                className="flex-1 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition cursor-pointer"
              >
                Register
              </button>
            </div>
          </div>
        )}
      </nav>

      {localReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <RegisterForm
            onClose={() => setLocalReg(false)}
            onSwitchToLogin={() => {
              setLocalReg(false);
              setLocalLog(true);
            }}
          />
        </div>
      )}
      {localLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <LoginForm
            onClose={() => setLocalLog(false)}
            onSwitchToRegister={() => {
              setLocalLog(false);
              setLocalReg(true);
            }}
          />
        </div>
      )}
    </>
  );
};

export default Navbar;
