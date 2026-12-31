import { useState } from 'react'
import { ArrowLeft, FileText, Shield } from 'lucide-react'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'

export type LegalKind = 'privacy' | 'terms'

export function LegalPage({ kind }: { kind: LegalKind }) {
  const isPrivacy = kind === 'privacy'
  const [lang, setLang] = useState<'en' | 'hi'>('en')
  return <main className="page legal-page">
    <header className="masthead">
      <Brand />
      <div className="masthead-tools"><ThemeControl /></div>
    </header>
    <article className="legal-content" aria-labelledby="legal-title" lang={isPrivacy && lang === 'hi' ? 'hi' : undefined}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '.75rem' }}>
        <span className="eyebrow">
          {isPrivacy ? <Shield aria-hidden="true" /> : <FileText aria-hidden="true" />}
          {' '}{isPrivacy ? 'Privacy' : 'Terms'}
        </span>
        {isPrivacy && (
          <div className="theme-control" role="group" aria-label="Language">
            <button type="button" className={lang === 'en' ? 'theme-active' : ''}
              aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            <button type="button" className={lang === 'hi' ? 'theme-active' : ''}
              aria-pressed={lang === 'hi'} onClick={() => setLang('hi')}>हिन्दी</button>
          </div>
        )}
      </div>
      <h1 id="legal-title">{isPrivacy ? (lang === 'hi' ? 'गोपनीयता नीति (संक्षिप्त)' : 'Privacy Policy') : 'Terms of Use'}</h1>
      <p className="legal-updated">Last updated: December 31, 2026</p>

      {isPrivacy && lang === 'hi' ? <>
        <section>
          <h2>संक्षिप्त जानकारी</h2>
          <p>YayPlay एक नि:शुल्क हॉबी पार्टी-गेम प्लेटफ़ॉर्म है जिसे अभिषेक पटेल संचालित करते हैं। हम कोई विज्ञापन नहीं चलाते और न ही आपका व्यक्तिगत डेटा बेचते या साझा करते हैं।</p>
        </section>
        <section>
          <h2>अतिथि खेल (बिना अकाउंट)</h2>
          <p>गेम खेलने के लिए किसी अकाउंट की आवश्यकता नहीं है। रूम कोड, नाम और अवतार केवल सक्रिय रूम के दौरान अस्थायी रूप से सहेजे जाते हैं। आपके कार्ड के हाथ डेटाबेस में सहेजे नहीं जाते।</p>
        </section>
        <section>
          <h2>वैकल्पिक प्रोफ़ाइल (18+ या माता-पिता की सहमति)</h2>
          <p>भारत के DPDP अधिनियम 2023 के तहत, वैकल्पिक Google या ईमेल कोड (OTP) प्रोफ़ाइल केवल आपकी स्पष्ट सहमति के बाद और 18+ आयु (या सत्यापित माता-पिता की सहमति) पर बनाई जाती है। आप <a href="/profile">Profile</a> पेज से कभी भी सहमति वापस ले सकते हैं और अपना सारा प्रोफ़ाइल व मैच इतिहास डेटा हटा सकते हैं।</p>
        </section>
        <section>
          <h2>शिकायत निवारण अधिकारी व आपके अधिकार</h2>
          <p><strong>डेटा फ़िड्युशियरी व शिकायत अधिकारी:</strong> अभिषेक पटेल (YayPlay)। आपको अपने डेटा तक पहुँच, सुधार, विलोपन (इरेज़र), नामांकन और अनसुलझी शिकायत को <strong>भारत के डेटा संरक्षण बोर्ड (DPBI)</strong> के पास भेजने का अधिकार है।</p>
        </section>
      </> : isPrivacy ? <>
        <section>
          <h2>Overview &amp; no-tracking commitment</h2>
          <p>YayPlay is a free, independent hobby party-game platform operated by Abhishek Patel. We do not run ads, sell or share personal information for cross-context behavioral advertising, or load third-party marketing trackers.</p>
        </section>
        <section>
          <h2>Information we collect &amp; why</h2>
          <p><strong>Guest play (no account):</strong> When you host, join, or connect a shared display, your browser creates a temporary anonymous session stored only in that browser tab (<code>sessionStorage</code>) so you can reconnect during a match. Room codes, display nicknames, chosen avatar color/icon IDs, and temporary room standings live in our Supabase database only while the room is active. Private card hands are transmitted over authorized private channels and are not stored in the database.</p>
          <p><strong>Browser preferences:</strong> Light/Dark theme, sound mute state, and optional remembered guest nickname/avatar stay locally in your browser (<code>localStorage</code>) and can be cleared at any time.</p>
          <p><strong>Optional profiles (India DPDP: 18+ or verifiable parental consent):</strong> If you choose to sign in via Google OAuth or an email verification code (OTP), we ask for explicit, unbundled consent before processing your email, chosen display alias, avatar color/icon ID, Hall of Fame opt-in preference, and linked personal match history. Your profile session is stored separately from anonymous game seats so signing in or out never interrupts an active match.</p>
          <p><strong>Minimal aggregate audit log:</strong> For reliability monitoring, YayPlay may record aggregate match events (room created/ended timestamps, game ID, player count, and winner type: profile, guest, or none) without player names, card hands, or IP addresses.</p>
        </section>
        <section>
          <h2>Service providers &amp; cross-border hosting</h2>
          <p>YayPlay relies on free-tier infrastructure providers to operate the game: <strong>Vercel</strong> (web hosting), <strong>Supabase</strong> (database, Realtime channels, and authentication), <strong>Cloudflare Turnstile</strong> (bot protection on public deployments), <strong>Google OAuth</strong> (optional sign-in), and <strong>Brevo</strong> (transactional SMTP delivery for email verification codes). Your data may be processed on servers located outside your home country by these providers under their standard security and data-transfer safeguards.</p>
        </section>
        <section>
          <h2>Data retention &amp; security</h2>
          <p>Traffic is encrypted in transit (HTTPS/WSS) and database access is restricted by row-level security (RLS). Active room leases expire after five minutes without host renewal and are removed by scheduled cleanup. Unused anonymous identities are eligible for automated cleanup after 30 days of inactivity. Minimal aggregate audit logs are retained for up to 90 days. Optional profile and history records remain until you delete them or delete your account.</p>
        </section>
        <section>
          <h2>Hall of Fame &amp; trusted host</h2>
          <p>Match history is saved only after you link your signed-in profile to your seat in a room, and only for matches that finish after you link. When Hall of Fame publication is enabled on a room (default on unless turned off by the host before Start), opted-in profile placements appear publicly using only your chosen display alias, avatar, game, rank, and win count. Solo games and walkovers are never published. Guest names, guest-only matches, room codes, card hands, and email addresses are never published. Turning off the Hall of Fame option removes your already published entries. Deleting a match from your personal history removes its linked Hall of Fame win and prevents re-importing it from the same room. Note that the host browser coordinates the live game in memory, so never share a room code publicly unless you want anyone with that code to request admission.</p>
        </section>
        <section>
          <h2>India DPDP Act, 2023 notice &amp; your rights</h2>
          <p><strong>Data Fiduciary:</strong> YayPlay (operated by Abhishek Patel). Under India&rsquo;s Digital Personal Data Protection Act, 2023 (and comparable laws including EU/UK GDPR and California CCPA/CPRA), you have the right to: (1) access a summary of your personal data, (2) correct or update your alias and avatar, (3) withdraw consent and erase your profile, personal history, and linked Hall of Fame entries directly from the <a href="/profile">Profile</a> page, (4) nominate another individual to exercise your rights in the event of death or incapacity, and (5) seek grievance redressal or escalate an unresolved complaint to the <strong>Data Protection Board of India (DPBI)</strong> (or your local data protection authority). YayPlay does not sell, rent, or share personal data for targeted advertising.</p>
        </section>
        <section>
          <h2>Children&rsquo;s privacy (India DPDP Sec. 9)</h2>
          <p>Families may play as guests with zero accounts and no persistent personal data collected. Under India&rsquo;s DPDP Act, optional profile accounts are restricted to users aged <strong>18 and older</strong> unless verifiable parental consent is provided. We do not knowingly conduct behavioral monitoring or targeted advertising directed at children.</p>
        </section>
        <section>
          <h2>Contact, Grievance Officer &amp; updates</h2>
          <p><strong>Grievance Officer / Operator:</strong> Abhishek Patel (YayPlay). Privacy questions, deletion requests, or grievances can be sent through the dedicated contact email published prior to general public launch. We update the &ldquo;Last updated&rdquo; date above whenever this policy changes.</p>
        </section>
      </> : <>
        <section>
          <h2>Free hobby service, no warranty</h2>
          <p>YayPlay is an independent, free hobby project operated by Abhishek Patel with no ads or paid tiers (optional Buy Me a Coffee support is available). The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; with no uptime guarantee. Free-tier hosting, database, email, and Realtime limits may occasionally pause or restrict rooms.</p>
        </section>
        <section>
          <h2>Acceptable play &amp; conduct</h2>
          <p>Please choose respectful nicknames and do not attempt to disrupt rooms, harass other players, bypass access controls or CAPTCHAs, scrape data, or automate abusive traffic against the service. Hosts may lock rooms, remove players, or end a room at any time.</p>
        </section>
        <section>
          <h2>Devices, internet &amp; host responsibility</h2>
          <p>YayPlay requires an active internet connection. Because the host browser owns live game state, refreshing, sleeping, or closing the host page may interrupt or end an active match. Do not share room codes publicly if you want a private session.</p>
        </section>
        <section>
          <h2>Optional accounts &amp; Hall of Fame</h2>
          <p>Optional profile accounts are intended for users aged 18 and older (or with verifiable parental consent under India&rsquo;s DPDP Act). You are responsible for keeping your email account and private seat-recovery codes secure. Published Hall of Fame entries show only opted-in profile aliases and game results.</p>
        </section>
        <section>
          <h2>Intellectual property &amp; trademarks</h2>
          <p>YayPlay is an independent original platform and is not affiliated with or endorsed by Mattel, Inc. or any third-party card/board game publisher. Game implementations use YayPlay&rsquo;s own naming, wording, and visual artwork.</p>
        </section>
        <section>
          <h2>Limitation of liability &amp; changes</h2>
          <p>To the maximum extent permitted by applicable law, the operator of YayPlay is not liable for indirect, incidental, or consequential damages arising from use of this free hobby service. These terms may be updated as YayPlay evolves; continued use indicates acceptance of the latest version.</p>
        </section>
      </>}

      <div className="legal-actions">
        <a className="button button-secondary" href="/"><ArrowLeft aria-hidden="true" />Back to YayPlay</a>
      </div>
    </article>
  </main>
}
