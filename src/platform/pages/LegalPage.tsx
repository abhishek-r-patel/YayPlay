import { useState } from 'react'
import { ArrowLeft, FileText, Shield } from 'lucide-react'
import { Brand } from '../components/Brand'
import { ThemeControl } from '../components/ThemeControl'
import { codelessReturnEnabled } from '../lib/clientRoom'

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
      <p className="legal-updated">Last updated: January 1, 2027</p>

      {isPrivacy && lang === 'hi' ? <>
        <section>
          <h2>संक्षिप्त जानकारी</h2>
          <p>YayPlay एक नि:शुल्क हॉबी पार्टी-गेम प्लेटफ़ॉर्म है जिसे अभिषेक पटेल संचालित करते हैं। हम कोई विज्ञापन नहीं चलाते और न ही आपका व्यक्तिगत डेटा बेचते या साझा करते हैं।</p>
        </section>
        <section>
          <h2>अतिथि खेल (बिना अकाउंट)</h2>
          <p>आपकी अस्थायी साइन-इन और सीट इस डिवाइस के ब्राउज़र में localStorage में रहती हैं, ताकि टैब बंद करके दोबारा खोलने पर आप वापस खेल सकें। होस्ट, खिलाड़ी और टीवी की साइन-इन अलग-अलग रहती हैं। रूम छोड़ने, Not you? चुनने, हटाए जाने, रूम बंद होने या 24 घंटे तक इस्तेमाल न होने पर इन्हें भुला दिया जाता है। यह सफ़ाई अगली बार ऐप खोलने पर भी हो सकती है। अगर ब्राउज़र स्टोरेज रोकता है, तो जानकारी केवल टैब में या मेमोरी में रहती है और टैब बंद होने पर खो सकती है।</p>
          <p>गेम खेलने के लिए किसी अकाउंट की आवश्यकता नहीं है। रूम कोड, नाम और अवतार केवल सक्रिय रूम के दौरान अस्थायी रूप से सहेजे जाते हैं। होस्ट का पेज रीफ़्रेश होने पर गेम जारी रह सके, इसलिए होस्ट का पेज चल रहे गेम की एक निजी कॉपी सहेजता है, जिसमें कार्ड के हाथ भी होते हैं। इसे केवल वही होस्ट खोल सकता है। गेम खत्म होने, होस्ट के दूसरा गेम चुनने या रूम बंद होने पर यह हटा दी जाती है। होस्ट के चले जाने के बाद रूम ज़्यादा से ज़्यादा लगभग 24 घंटे में बंद हो जाता है।</p>
          {codelessReturnEnabled() && <p>दूसरे फ़ोन से वापस आने के लिए अपना नाम चुनकर होस्ट से अनुमति माँगें। अनुरोध 3 मिनट में समाप्त होता है; इससे रूम या आपकी सीट समाप्त नहीं होती। अनुरोध और उसके निर्णय रूम बंद होने तक सहेजे जाते हैं। केवल अनुरोध करने वाला खिलाड़ी और होस्ट इन्हें देख सकते हैं। अनुमति मिलने पर पुराना फ़ोन उस सीट तक पहुँच खो देता है।</p>}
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
          <p><strong>Guest play (no account):</strong> Your temporary anonymous sign-in and saved seat stay on this device in <code>localStorage</code>, with separate sign-ins for the host, player and TV, so closing and reopening a tab can return you to the game. They are forgotten when you leave, choose <strong>Not you?</strong>, are removed, the room closes, or after 24 hours without use. Cleanup can happen when you next open the app. If browser storage is blocked, we use tab storage, then memory; closing that tab may lose your place. Room codes, display nicknames, chosen avatar color/icon IDs, and temporary room standings live in our Supabase database only while the room is active. Private card hands travel over authorized private channels. The host also saves a private copy of the running game, including hands. Only that host can open it, and it is deleted when the game ends, when the host picks another game, or when the room closes, which is at most about 24 hours after the host leaves.</p>
          <p><strong>Browser preferences:</strong> Light/Dark theme, sound mute state, and optional remembered guest nickname/avatar stay locally in your browser (<code>localStorage</code>) and can be cleared at any time.</p>
          {codelessReturnEnabled() && <p><strong>Returning on another phone:</strong> You choose a saved player and ask the host for approval. Requests expire after 3 minutes; this does not close the room or remove the seat. Requests and decisions are kept until the room is deleted, to prevent repeated unwanted requests. Only the asking player and host can access them. Approval moves access to the new phone, including the existing seat’s linked profile; the old phone loses access to that seat.</p>}
          <p><strong>Optional profiles (India DPDP: 18+ or verifiable parental consent):</strong> If you choose to sign in via Google OAuth or an email verification code (OTP), we ask for explicit, unbundled consent before processing your email, chosen display alias, avatar color/icon ID, Hall of Fame opt-in preference, and linked personal match history. Your profile session is stored separately from anonymous game seats so signing in or out never interrupts an active match.</p>
          <p><strong>Minimal aggregate audit log:</strong> For reliability monitoring, YayPlay may record aggregate match events (room created/ended timestamps, game ID, player count, and winner type: profile, guest, or none) without player names, card hands, or IP addresses.</p>
        </section>
        <section>
          <h2>Service providers &amp; cross-border hosting</h2>
          <p>YayPlay relies on free-tier infrastructure providers to operate the game: <strong>Vercel</strong> (web hosting), <strong>Supabase</strong> (database, Realtime channels, and authentication), <strong>Cloudflare Turnstile</strong> (bot protection on public deployments), <strong>Google OAuth</strong> (optional sign-in), and <strong>Brevo</strong> (transactional SMTP delivery for email verification codes). Your data may be processed on servers located outside your home country by these providers under their standard security and data-transfer safeguards.</p>
        </section>
        <section>
          <h2>Data retention &amp; security</h2>
          <p>Traffic is encrypted in transit (HTTPS/WSS) and database access is restricted by row-level security (RLS). A room and its contents are deleted when the host ends it, or by scheduled cleanup once the host has been away for 24 hours. Unused anonymous identities are eligible for automated cleanup after 30 days of inactivity. Minimal aggregate audit logs are retained for up to 90 days. Optional profile and history records remain until you delete them or delete your account.</p>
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
          <p>YayPlay requires an active internet connection. The host browser runs the game, so sleeping or closing it pauses play. Reopen /host on the same device and choose Go back to room to restore a saved match; a refresh returns automatically. Losing the host device or its browser data can still end the match. Do not share room codes publicly if you want a private session.</p>
        </section>
        <section>
          <h2>Optional accounts &amp; Hall of Fame</h2>
          <p>Optional profile accounts are intended for users aged 18 and older (or with verifiable parental consent under India&rsquo;s DPDP Act). You are responsible for keeping your email account{!codelessReturnEnabled() && ' and private seat-recovery codes'} secure. {codelessReturnEnabled() && 'Hosts must check who is asking before approving a return on another phone. '}Published Hall of Fame entries show only opted-in profile aliases and game results.</p>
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
