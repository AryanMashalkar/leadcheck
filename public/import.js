// Finds company websites in pasted emails, spreadsheets or notes. Runs only in the browser:
// nothing here is sent or stored, and only the part after the @ of an address is ever kept.
const PERSONAL_MAIL = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.fr', 'hotmail.co.uk', 'live.com', 'msn.com', 'yahoo.com', 'yahoo.fr', 'yahoo.co.uk', 'yahoo.co.in', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'gmx.com', 'gmx.de', 'gmx.net', 'web.de', 'orange.fr', 'free.fr', 'laposte.net', 'sfr.fr', 'wanadoo.fr', 'mail.com', 'mail.ru', 'yandex.ru', 'yandex.com', 'qq.com', '163.com', 'rediffmail.com', 'zohomail.com', 'fastmail.com', 'hey.com', 'duck.com']);
const SOCIAL = new Set(['linkedin.com', 'lnkd.in', 'x.com', 'twitter.com', 't.co', 'facebook.com', 'fb.com', 'instagram.com', 'tiktok.com', 'youtube.com', 'youtu.be', 'wa.me', 'whatsapp.com', 't.me', 'discord.gg', 'reddit.com', 'pinterest.com', 'threads.net']);
// Mail delivery and markup hosts that turn up in raw emails but are never the lead.
const PLUMBING = new Set(['amazonses.com', 'sendgrid.net', 'mailgun.org', 'mcsv.net', 'list-manage.com', 'mandrillapp.com', 'w3.org', 'schema.org', 'googleusercontent.com', 'gstatic.com', 'googleapis.com', 'cloudfront.net', 'example.com', 'example.org', 'localhost.com']);
// Bare names such as "notes.md" or "Jane.Smith" are common in prose, so only familiar endings count without http or @.
const BARE = new Set('com io co ai dev app net org eu fr de uk in us ca es it nl be ch at se no dk fi pl pt ie au nz br mx sg jp kr za tech cloud software so sh gg xyz me tv studio agency shop store'.split(' '));
const TWO_PART = /^(co|com|org|net|ac|gov|edu)\.[a-z]{2}$/;
const HOSTS = /^(github\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|onrender\.com|herokuapp\.com|myshopify\.com|web\.app|webflow\.io|wixsite\.com)$/;

// mail.acme.co.uk -> acme.co.uk, but shop.myshopify.com stays whole because each subdomain is a different company.
export function companyDomain(host) {
  const parts = host.toLowerCase().replace(/\.$/, '').split('.');
  const tail = parts.slice(-2).join('.');
  return parts.slice(TWO_PART.test(tail) || HOSTS.test(tail) ? -3 : -2).join('.');
}

export function extractCompanies(text) {
  const found = new Set();
  const skipped = { personal: new Set(), social: new Set() };
  const keep = (host, address) => {
    const domain = companyDomain(host);
    if (PERSONAL_MAIL.has(domain)) return void (address && skipped.personal.add(address.toLowerCase()));
    if (SOCIAL.has(domain)) return void skipped.social.add(domain);
    if (!PLUMBING.has(domain) && domain.includes('.')) found.add(domain);
  };
  const pattern = /([\w.+%-]+)@((?:[a-z0-9-]+\.)+[a-z]{2,24})|https?:\/\/((?:[a-z0-9-]+\.)+[a-z]{2,24})[^\s"'<>),;]*|(?<![\w@./-])((?:[a-z0-9-]+\.)+[a-z]{2,24})(?![\w@-])/gi;
  // Matching word by word, with a length cap, keeps a huge attachment or encoded block from freezing the page.
  for (const word of String(text).split(/[\s<>"'(),;|]+/)) {
    if (!word.includes('.')) continue;
    for (const [, user, mail, link, bare] of word.slice(0, 300).matchAll(pattern)) {
      if (mail) keep(mail, `${user}@${mail}`);
      else if (link) keep(link);
      else if (BARE.has(bare.split('.').pop().toLowerCase())) keep(bare);
    }
  }
  return { domains: [...found], personal: skipped.personal.size, social: skipped.social.size };
}
