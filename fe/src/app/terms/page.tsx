import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicNavbar } from "@/src/features/shared/social-connect/component/PublicNavbar";
import { PublicFooter } from "@/src/features/shared/social-connect/component/PublicFooter";

export const metadata: Metadata = {
  title: "Terms of Service — GN Social Studio",
  description:
    "Terms of Service governing official Meta Facebook Pages and TikTok channel connection and management on GN Social Studio.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-stone-800">
      <PublicNavbar showBackToHome />

      <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-white p-8 sm:p-10 rounded-2xl shadow-sm border border-stone-200/90">
          <div className="border-b border-stone-200 pb-5 mb-6">
            <Link
              href="/"
              className="text-xs font-bold text-[#8C6324] hover:underline"
            >
              &larr; Quay lại Trang chủ GN Social Studio
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 mt-2">
              Terms of Service
            </h1>
            <p className="text-xs text-stone-500 mt-1">
              Last updated: December 11, 2026 &bull; Domain:{" "}
              <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                https://nguyen-video.vercel.app
              </code>
            </p>
          </div>

          <div className="space-y-6 text-sm text-stone-700 leading-relaxed">
            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">1. Acceptance of Terms</h2>
              <p>
                By accessing or using GN Social Studio (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or
                &ldquo;service&rdquo;) at{" "}
                <code className="bg-stone-100 px-1.5 py-0.5 rounded text-stone-800">
                  https://nguyen-video.vercel.app
                </code>
                , you agree to comply with these Terms of Service and all applicable Meta Platform
                Terms and TikTok Developer Terms.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">2. Description of Service</h2>
              <p>
                GN Social Studio provides an authorized social channel connection and creator
                management interface. Through explicit user authorization, creators and Page
                administrators can link their Facebook Pages and TikTok accounts to review channel
                profiles, inspect engagement metrics, view synced posts or videos, and manage
                connected channel permissions from a single workspace.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                3. Official Third-Party API Integrations
              </h2>
              <p>
                Our platform integrates exclusively with official APIs, including the Meta Graph API
                for Facebook Pages and the TikTok for Developers Login Kit &amp; Open API v2. When
                you connect an account, you authorize us strictly within the consented scopes to:
              </p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>
                  Retrieve your managed Facebook Pages list, Page profile metadata, follower counts,
                  and published Page media (<code className="bg-stone-100 px-1 rounded">pages_show_list</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">pages_read_engagement</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">pages_read_user_content</code>).
                </li>
                <li>
                  Retrieve your TikTok display profile, follower/like statistics, and public video
                  catalog (<code className="bg-stone-100 px-1 rounded">user.info.basic</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">user.info.profile</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">user.info.stats</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">video.list</code>).
                </li>
                <li>
                  Support user-initiated actions only; you may revoke permissions at any time using
                  the in-app disconnect controls or your social platform security settings.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                4. User Ownership &amp; Acceptable Use
              </h2>
              <p>
                You retain full ownership and responsibility for every Page, channel, and piece of
                media linked through GN Social Studio. You agree not to use the service to distribute
                unsolicited spam, infringe intellectual property, impersonate third parties, or
                violate Facebook Community Standards or TikTok Community Guidelines.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                5. Disclaimer &amp; Limitation of Liability
              </h2>
              <p>
                The service is provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo;
                basis. Availability of connected channel data depends on third-party platform APIs
                and the validity of user-granted authorization tokens.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">6. Contact Us</h2>
              <p>
                If you have questions about these Terms or require support, please email{" "}
                <span className="font-semibold text-stone-900">
                  support@nguyen-video.vercel.app
                </span>
                .
              </p>
            </section>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
