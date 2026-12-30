import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const UPDATED = '30 December 2026';
const CONTACT = 'support@rentright.in';

function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-5 pt-12 sm:px-8 md:pt-20">
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-stone">Last updated {UPDATED}</p>
      <p className="mt-6 text-[15px] leading-relaxed">{intro}</p>
      <div className="mt-8 flex flex-col gap-8 text-[15px] leading-relaxed [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_p]:mt-2">
        {children}
      </div>
    </article>
  );
}

const Mail = () => <a href={`mailto:${CONTACT}`} className="font-medium text-forest underline underline-offset-4">{CONTACT}</a>;

export function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="This policy explains what information RentRight collects when you use the website, why we collect it, and the choices you have."
    >
      <section>
        <h2>Information we collect</h2>
        <ul>
          <li><strong>Account details:</strong> your name, email address, mobile number, password (stored encrypted by our sign-in provider) and account type (Renter or Admin).</li>
          <li><strong>Google sign-in:</strong> if you choose “Continue with Google”, Google shares your name, email address and profile picture with us. We do not receive your Google password and we do not access your Gmail, Drive, contacts or any other Google data.</li>
          <li><strong>Activity on RentRight:</strong> homes you shortlist, visits you book, inquiries you send, and listings admins create.</li>
          <li><strong>Technical data:</strong> basic logs such as browser type and request times, used to keep the service running and secure.</li>
        </ul>
      </section>

      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To create and secure your account, and to send emails you need, such as account confirmation and password resets.</li>
          <li>To show your shortlist, arrange property visits and pass inquiries between renters and property admins.</li>
          <li>To share your phone number with a property admin only after you confirm a visit.</li>
          <li>To answer questions you type into the AI assistant.</li>
        </ul>
        <p>We do not sell your personal information or use it for advertising.</p>
      </section>

      <section>
        <h2>Services that process data for us</h2>
        <ul>
          <li><strong>Supabase:</strong> accounts, sign-in and the database.</li>
          <li><strong>Google:</strong> Google sign-in, and Google Gemini for the AI assistant’s answers.</li>
          <li><strong>Vercel:</strong> hosting the website.</li>
        </ul>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>We keep your information while your account is open. When you ask us to delete your account, we remove your personal information, except where we must keep records by law.</p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>Edit your name, phone and email from your account page.</li>
          <li>Ask us for a copy of your data, or to delete your account, by emailing <Mail />.</li>
          <li>Remove RentRight’s access to your Google account at any time from your Google Account’s security settings.</li>
        </ul>
      </section>

      <section>
        <h2>Contact</h2>
        <p>Questions about this policy? Email <Mail />. See also our <Link to="/terms" className="font-medium text-forest underline underline-offset-4">terms of service</Link>.</p>
      </section>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage
      title="Terms of service"
      intro="These terms apply when you use RentRight to search for homes, book visits or list properties. By creating an account you agree to them."
    >
      <section>
        <h2>Your account</h2>
        <ul>
          <li>Give accurate details and keep your password private. You are responsible for activity on your account.</li>
          <li>Renter accounts are for finding homes. Admin accounts are for people who manage the properties they list.</li>
          <li>We may suspend accounts that break these terms or misuse the service.</li>
        </ul>
      </section>

      <section>
        <h2>Listings and visits</h2>
        <ul>
          <li>Admins must only list properties they are allowed to rent out, with honest prices, photos and details.</li>
          <li>RentRight helps renters and admins connect. Rental agreements, deposits and payments are between the renter and the property owner.</li>
          <li>Treat people you meet through RentRight with respect, and turn up to visits you book or cancel them in advance.</li>
        </ul>
      </section>

      <section>
        <h2>Acceptable use</h2>
        <p>Don’t post false or offensive content, collect other users’ data, try to break or overload the service, or use it for anything illegal.</p>
      </section>

      <section>
        <h2>AI assistant</h2>
        <p>The AI assistant can make mistakes. Check important details, such as rent, deposit and availability, with the property admin before you decide.</p>
      </section>

      <section>
        <h2>Liability</h2>
        <p>RentRight is provided “as is”. We work to keep listings accurate but cannot guarantee every detail, and we are not responsible for agreements made between renters and owners.</p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>We may update these terms and will change the date above when we do. Questions? Email <Mail />. Read our <Link to="/privacy" className="font-medium text-forest underline underline-offset-4">privacy policy</Link>.</p>
      </section>
    </LegalPage>
  );
}
