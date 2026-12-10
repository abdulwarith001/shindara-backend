const CONTACT_EMAIL = "abdulwarith@enigmare.xyz";
const EFFECTIVE_DATE = "December 10, 2026";

const sharedStyles = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background-color: #FAF7F2;
    color: #1A1612;
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    line-height: 1.65;
    padding: 32px 20px 64px;
    -webkit-font-smoothing: antialiased;
  }
  .container {
    max-width: 760px;
    margin: 0 auto;
    background: #FFFFFF;
    border: 1px solid #EBE5DC;
    border-radius: 24px;
    padding: 40px 36px;
    box-shadow: 0 10px 30px rgba(26, 22, 18, 0.04);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-family: 'Playfair Display', Georgia, serif;
    font-size: 18px;
    font-weight: 700;
    color: #C5934B;
    margin-bottom: 16px;
    letter-spacing: 0.4px;
  }
  h1 {
    font-family: 'Playfair Display', Georgia, serif;
    font-size: 32px;
    font-weight: 700;
    color: #1A1612;
    margin-bottom: 8px;
    line-height: 1.2;
  }
  .meta {
    font-size: 14px;
    color: #7A7265;
    margin-bottom: 28px;
    padding-bottom: 20px;
    border-bottom: 1px solid #EBE5DC;
  }
  h2 {
    font-family: 'Playfair Display', Georgia, serif;
    font-size: 21px;
    font-weight: 700;
    color: #1A1612;
    margin-top: 28px;
    margin-bottom: 10px;
  }
  p {
    font-size: 15px;
    color: #3B352E;
    margin-bottom: 14px;
  }
  ul, ol {
    margin: 8px 0 16px 22px;
    color: #3B352E;
    font-size: 15px;
  }
  li {
    margin-bottom: 8px;
  }
  a {
    color: #B3823B;
    text-decoration: underline;
  }
  .callout {
    background: #FAF7F2;
    border: 1px solid #E5D9C5;
    border-left: 4px solid #C5934B;
    border-radius: 14px;
    padding: 18px 20px;
    margin: 20px 0;
  }
  .callout p:last-child {
    margin-bottom: 0;
  }
  .footer {
    margin-top: 36px;
    padding-top: 20px;
    border-top: 1px solid #EBE5DC;
    font-size: 13px;
    color: #8A8175;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
  }
  @media (max-width: 600px) {
    .container { padding: 28px 20px; }
    h1 { font-size: 26px; }
  }
`;

export function renderPrivacyPolicyHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Privacy Policy • Shindara</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
  <style>${sharedStyles}</style>
</head>
<body>
  <main class="container">
    <div class="brand">✦ Shindara</div>
    <h1>Privacy Policy</h1>
    <p class="meta">Effective Date: ${EFFECTIVE_DATE} &middot; Developer: Enigmare &middot; App: Shindara (com.enigmare.shindara)</p>

    <p>Shindara ("we", "our", or "us") is a private memory-keeping app designed to help parents, partners, friends, and individuals preserve photos, videos, voice recordings, written stories, and future milestone letters. Protecting your family's privacy is foundational to how Shindara is built.</p>

    <h2>1. Information We Collect</h2>
    <p>We only collect information necessary to provide and sync your private memory archive:</p>
    <ul>
      <li><strong>Account Information:</strong> Your name, email address, and encrypted authentication credentials when you create an account or sign in.</li>
      <li><strong>Keepsake &amp; Profile Details:</strong> Names, relationship labels (e.g., child, partner, friend, self), optional profile photos, and milestone dates (such as birthdays or anniversaries) that you choose to enter.</li>
      <li><strong>User-Generated Content:</strong> Photos, videos, voice recordings, written stories, captions, optional location labels, and sealed future letters that you voluntarily capture or upload.</li>
      <li><strong>Co-Author Invitations:</strong> Invite codes and membership records when you explicitly invite trusted family members or partners to share a keepsake.</li>
      <li><strong>Basic Diagnostics:</strong> Minimal technical logs (such as error reports and app version) used solely to keep the service reliable and secure.</li>
    </ul>

    <h2>2. Device Permissions We Request</h2>
    <p>Shindara requests device permissions only when you choose to use the related feature:</p>
    <ul>
      <li><strong>Camera &amp; Photo Library:</strong> To capture new photos/videos or select existing media to add to your chapters.</li>
      <li><strong>Microphone:</strong> To record voice notes and audio memories.</li>
      <li><strong>Biometrics (Face ID / Fingerprint):</strong> Optional local device lock to protect access to your archive. Biometric data is handled strictly by your device's operating system and is never sent to our servers.</li>
    </ul>

    <h2>3. How We Use Your Information</h2>
    <ul>
      <li>To store, organize, and sync your chapters, moments, voice recordings, and future letters across your devices and invited co-authors.</li>
      <li>To support offline capture and automatic background syncing once an internet connection is restored.</li>
      <li>To generate downloadable personal archive exports when you request one.</li>
      <li>To maintain account security, authenticate sessions, and provide customer support.</li>
    </ul>

    <div class="callout">
      <p><strong>No Ads &amp; No Data Selling:</strong> Shindara does not display third-party advertisements, does not sell your personal information, and never uses your private family photos, videos, or voice recordings for advertising or marketing.</p>
    </div>

    <h2>4. Data Sharing &amp; Storage</h2>
    <p>Your memories are private by default and visible only to you and the specific co-authors you explicitly invite. We use trusted cloud infrastructure and encrypted object storage solely to host your database and media files. All data transmitted between the Shindara app and our servers is encrypted in transit using HTTPS/TLS.</p>

    <h2>5. Data Retention, Export &amp; Account Deletion</h2>
    <p>We retain your account and content for as long as your account remains active so your memories stay accessible. You can export your archive from within the app or permanently delete your account and associated data at any time. See our <a href="/delete-account">Account &amp; Data Deletion</a> page for full instructions.</p>

    <h2>6. Children's Privacy</h2>
    <p>Shindara is intended for use by adults (such as parents and guardians) to preserve memories of their loved ones. The app is not directed at children under the age of 13, and we do not knowingly allow children under 13 to create accounts. If you believe a child has provided personal information directly to us without parental consent, please contact us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> and we will promptly delete it.</p>

    <h2>7. Changes to This Policy</h2>
    <p>We may update this Privacy Policy from time to time. When we do, we will update the Effective Date at the top of this page and notify users of material changes when appropriate.</p>

    <h2>8. Contact Us</h2>
    <p>If you have any questions, privacy requests, or concerns, please contact us at <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>.</p>

    <footer class="footer">
      <span>&copy; ${new Date().getFullYear()} Shindara &middot; Enigmare</span>
      <span><a href="/delete-account">Account &amp; Data Deletion</a> &middot; <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></span>
    </footer>
  </main>
</body>
</html>`;
}

export function renderDeleteAccountHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Account &amp; Data Deletion • Shindara</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
  <style>${sharedStyles}</style>
</head>
<body>
  <main class="container">
    <div class="brand">✦ Shindara</div>
    <h1>Account &amp; Data Deletion</h1>
    <p class="meta">App: Shindara (com.enigmare.shindara) &middot; Developer: Enigmare &middot; Support: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>

    <p>You have full control over your Shindara account and all memories stored in it. You can permanently delete your account and associated data directly inside the app or by submitting a deletion request via email.</p>

    <h2>Option 1: Delete Your Account Directly in the Shindara App (Immediate)</h2>
    <ol>
      <li>Open the <strong>Shindara</strong> app and sign in to your account.</li>
      <li>Tap the <strong>More</strong> tab in the bottom navigation bar.</li>
      <li>Scroll to the bottom and tap <strong>Delete Account</strong>.</li>
      <li>Confirm the deletion prompt. Your account and active session will be permanently removed immediately.</li>
    </ol>

    <h2>Option 2: Request Deletion Without the App</h2>
    <p>If you no longer have the Shindara app installed or cannot access your device, you can request account and data deletion by emailing us:</p>
    <div class="callout">
      <p>Send an email to <a href="mailto:${CONTACT_EMAIL}?subject=Shindara%20Account%20Deletion%20Request">${CONTACT_EMAIL}</a> with the subject line <strong>"Shindara Account Deletion Request"</strong> from the email address associated with your Shindara account.</p>
    </div>
    <p>We will verify your request and permanently delete your account and associated data within <strong>7 days</strong>, and send you a confirmation email once completed.</p>

    <h2>What Data Is Deleted</h2>
    <ul>
      <li>Your user profile (name, email address, and authentication credentials).</li>
      <li>All keepsake profiles owned solely by your account.</li>
      <li>All chapters, moments, written stories, captions, and sealed future letters created under your account.</li>
      <li>All uploaded photos, videos, and voice recordings stored in our cloud media storage for your account.</li>
      <li>Active sessions and pending invite links.</li>
    </ul>

    <h2>Data Retention &amp; Backups</h2>
    <p>Once deleted, your data is immediately removed from active production databases and cannot be recovered. Encrypted routine system backups, if any, are automatically purged within <strong>30 days</strong>. No personal data is retained for marketing or analytics purposes after deletion.</p>

    <footer class="footer">
      <span>&copy; ${new Date().getFullYear()} Shindara &middot; Enigmare</span>
      <span><a href="/privacy">Privacy Policy</a> &middot; <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></span>
    </footer>
  </main>
</body>
</html>`;
}
