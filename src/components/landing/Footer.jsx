import Link from "next/link";

const Footer = () => {
  return (
    <footer className="border-t border-white/10 bg-black/20 backdrop-blur-xl">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 md:grid-cols-4">
        {/* BRAND */}
        <div>
          <Link href="/">
            <h2 className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-3xl font-black text-transparent cursor-pointer">
              Helix
            </h2>
          </Link>

          <p className="mt-1 text-xs font-semibold tracking-wider text-violet-300 uppercase">
            A product of Seraphim Studio
          </p>

          <p className="mt-3 text-sm leading-relaxed text-gray-400">
            Collaborative productivity platform built for creators, developers,
            and modern teams.
          </p>
        </div>

        {/* PRODUCT */}
        <div className="md:col-span-3 grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-12">
          <div>
            <h3 className="mb-4 text-lg font-semibold">Product</h3>

            <div className="space-y-3 text-sm text-gray-400">
              <Link href="/#features" className="transition hover:text-white cursor-pointer block">
                Features
              </Link>

              <Link href="/#pricing" className="transition hover:text-white cursor-pointer block">
                Pricing
              </Link>

              <Link href="/about" className="transition hover:text-white cursor-pointer block">
                Integrations
              </Link>
            </div>
          </div>

          {/* COMPANY */}
          <div>
            <h3 className="mb-4 text-lg font-semibold">Company</h3>

            <div className="space-y-3 text-sm text-gray-400">
              <Link href="/about" className="transition hover:text-white cursor-pointer block">
                About
              </Link>

              <Link href="/privacy" className="transition hover:text-white cursor-pointer block">
                Privacy Policy
              </Link>

              <Link href="/terms" className="transition hover:text-white cursor-pointer block">
                Terms of Service
              </Link>

              <a href="mailto:seraphimcreationverse@gmail.com" className="transition hover:text-white cursor-pointer block">
                Contact
              </a>
            </div>
          </div>

          {/* RESOURCES */}
          <div>
            <h3 className="mb-4 text-lg font-semibold">Resources</h3>

            <div className="space-y-3 text-sm text-gray-400">
              <Link href="/about" className="transition hover:text-white cursor-pointer block">
                Product Tour
              </Link>

              <Link href="/#faqs" className="transition hover:text-white cursor-pointer block">
                FAQs
              </Link>

              <a href="mailto:seraphimcreationverse@gmail.com" className="transition hover:text-white cursor-pointer block">
                Support
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-6 text-sm text-gray-500 md:flex-row">
          <p>© 2026 Helix — A product of Seraphim Studio. All rights reserved.</p>

          <nav aria-label="Legal" className="flex gap-6">
            <Link href="/privacy" className="cursor-pointer transition hover:text-white">
              Privacy Policy
            </Link>

            <Link href="/terms" className="cursor-pointer transition hover:text-white">
              Terms of Service
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
