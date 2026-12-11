import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicNavbar } from "@/src/features/shared/social-connect/component/PublicNavbar";
import { PublicFooter } from "@/src/features/shared/social-connect/component/PublicFooter";

export const metadata: Metadata = {
  title: "Privacy Policy — GN Social Studio",
  description:
    "Privacy Policy, API permission disclosures, and Data Deletion instructions for GN Social Studio (Meta Facebook Pages & TikTok Open API).",
};

export default function PrivacyPolicyPage() {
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
              Privacy Policy &amp; Data Deletion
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
              <h2 className="text-base font-bold text-stone-900 mb-2">1. Overview</h2>
              <p>
                GN Social Studio (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) provides
                a unified workspace for creators and Page administrators to connect authorized
                Facebook Pages and TikTok accounts. This Privacy Policy describes what data is
                processed when you grant explicit permission via official Meta Graph API and TikTok
                OAuth v2 flows, how it is protected, and how you can delete it at any time.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                2. Information We Process From Official APIs
              </h2>
              <ul className="list-disc pl-5 mt-2 space-y-2">
                <li>
                  <strong>Meta / Facebook Pages Data:</strong> When an administrator connects a
                  Facebook account via{" "}
                  <Link href="/connect/facebook" className="text-[#1877F2] font-semibold hover:underline">
                    /connect/facebook
                  </Link>{" "}
                  using official Meta Graph API permissions (
                  <code className="bg-stone-100 px-1 rounded">pages_show_list</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">pages_read_engagement</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">pages_read_user_content</code>, and{" "}
                  <code className="bg-stone-100 px-1 rounded">pages_manage_posts</code>), we process
                  only the managed Page IDs, Page names, categories, public avatar URLs, follower/fan
                  counts, public Page posts/videos, and the scoped access token needed to render your
                  selected Pages.
                </li>
                <li>
                  <strong>TikTok Account Data:</strong> When a creator links a TikTok profile via{" "}
                  <Link href="/connect/tiktok" className="text-stone-900 font-semibold hover:underline">
                    /connect/tiktok
                  </Link>{" "}
                  using TikTok Login Kit OAuth v2 (
                  <code className="bg-stone-100 px-1 rounded">user.info.basic</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">user.info.profile</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">user.info.stats</code>,{" "}
                  <code className="bg-stone-100 px-1 rounded">video.list</code>), we retrieve your
                  public display name, username, avatar URL, open ID, channel statistics, and public
                  video metadata authorized by you.
                </li>
                <li>
                  <strong>Internal Workspace Accounts (Optional):</strong> Users who sign in to an
                  internal team workspace provide their name and email strictly for authentication.
                  Public channel-connection preview pages do not require registration or login.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                3. How We Use Connected Channel Data
              </h2>
              <p>We strictly use API data solely to serve the channel owner&apos;s explicit actions:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Display connected Facebook Fanpages and TikTok profiles in your management view.</li>
                <li>Show Page/channel engagement metrics and public video or post lists requested by you.</li>
                <li>Execute actions only when explicitly initiated and confirmed by the authorized owner.</li>
              </ul>
              <p className="mt-2 font-semibold text-stone-900">
                We NEVER sell, rent, broker, or share your Facebook, Meta, or TikTok data with
                third-party advertisers or data brokers.
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">
                4. Data Storage &amp; Security
              </h2>
              <p>
                All API traffic is encrypted via HTTPS in transit. Access tokens are stored
                server-side and are never re-exposed in public client payloads after connection.
                Anonymous public inspection sessions are isolated per browser session identifier and
                cannot access any private workspace user&apos;s connected channels.
              </p>
            </section>

            <section id="data-deletion" className="scroll-mt-24 rounded-xl bg-stone-50 border border-stone-200 p-5">
              <h2 className="text-base font-bold text-stone-900 mb-2">
                5. User Data Deletion Instructions
              </h2>
              <p className="mb-2">
                You remain in full control of your connected channels and can revoke permissions or
                permanently delete your stored session data at any time through any of the following methods:
              </p>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>
                  <strong>Instant In-App Disconnection:</strong> Open{" "}
                  <Link href="/connect/facebook" className="text-[#1877F2] font-semibold hover:underline">
                    /connect/facebook
                  </Link>{" "}
                  and click <strong>&ldquo;Ngắt kết nối&rdquo;</strong>, or open{" "}
                  <Link href="/connect/tiktok" className="text-stone-900 font-semibold hover:underline">
                    /connect/tiktok
                  </Link>{" "}
                  and click <strong>&ldquo;Hủy liên kết&rdquo;</strong>. All associated tokens and
                  channel records for your session are immediately removed from our database.
                </li>
                <li>
                  <strong>Platform Security Settings:</strong> On Facebook, go to{" "}
                  <em>Settings &amp; Privacy &rarr; Settings &rarr; Business Integrations</em> and
                  remove the app. On TikTok, revoke access under{" "}
                  <em>Settings and Privacy &rarr; Security &rarr; Manage app permissions</em>.
                </li>
                <li>
                  <strong>Direct Email Deletion Request:</strong> Send a deletion request with your
                  Page ID or TikTok handle to{" "}
                  <span className="font-semibold text-stone-900">
                    privacy@nguyen-video.vercel.app
                  </span>{" "}
                  and we will purge all matching records within 48 hours.
                </li>
              </ol>
            </section>

            <section>
              <h2 className="text-base font-bold text-stone-900 mb-2">6. Contact Information</h2>
              <p>
                For privacy inquiries or reviewer questions, please contact:{" "}
                <span className="font-semibold text-stone-900">
                  privacy@nguyen-video.vercel.app
                </span>
              </p>
            </section>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
