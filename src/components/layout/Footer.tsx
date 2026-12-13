"use client";

import Link from "next/link";
import { FaXTwitter, FaInstagram, FaFacebookF, FaLinkedinIn } from "react-icons/fa6";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer 
      role="contentinfo" 
      className="relative bg-card text-orange-700 dark:text-orange-400 border-t border-orange-500/70 mt-auto overflow-hidden shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3.5">
        <div className="flex flex-row items-center justify-between gap-2 sm:gap-4 text-[11px] sm:text-xs">
          
          {/* Left: Copyright */}
          <div className="flex items-center shrink-0 text-orange-700 dark:text-orange-400">
            <p className="font-medium whitespace-nowrap" id="footer-copyright">
              &copy; {currentYear} OfferNearU
              <span className="hidden md:inline font-normal opacity-90">. All rights reserved.</span>
            </p>
          </div>

          {/* Center: Social Media Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <a
              href="https://twitter.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow OfferNearU on X (Twitter)"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-50/80 border border-orange-200/80 flex items-center justify-center text-orange-600 hover:bg-orange-500 hover:border-orange-500 hover:text-white transition-all duration-200"
            >
              <FaXTwitter className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow OfferNearU on Instagram"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-50/80 border border-orange-200/80 flex items-center justify-center text-orange-600 hover:bg-orange-500 hover:border-orange-500 hover:text-white transition-all duration-200"
            >
              <FaInstagram className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow OfferNearU on Facebook"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-50/80 border border-orange-200/80 flex items-center justify-center text-orange-600 hover:bg-orange-500 hover:border-orange-500 hover:text-white transition-all duration-200"
            >
              <FaFacebookF className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            </a>
            <a
              href="https://linkedin.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow OfferNearU on LinkedIn"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-50/80 border border-orange-200/80 flex items-center justify-center text-orange-600 hover:bg-orange-500 hover:border-orange-500 hover:text-white transition-all duration-200"
            >
              <FaLinkedinIn className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </a>
          </div>

          {/* Right: Terms & Privacy */}
          <div className="flex items-center gap-3 sm:gap-5 text-orange-700 dark:text-orange-400 shrink-0 font-medium">
            <Link 
              href="/terms" 
              className="hover:text-orange-800 dark:hover:text-orange-300 transition-colors whitespace-nowrap"
              id="footer-link-terms"
            >
              Terms
            </Link>
            <Link 
              href="/privacy" 
              className="hover:text-orange-800 dark:hover:text-orange-300 transition-colors whitespace-nowrap"
              id="footer-link-privacy"
            >
              Privacy
            </Link>
          </div>

        </div>
      </div>
    </footer>
  );
}
