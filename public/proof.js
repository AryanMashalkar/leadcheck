// Replacements are one character for one, so positions in the flattened copy match the original.
export const flat = (s) => s.toLowerCase().replace(/\s/g, ' ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');

// A link that opens the real page scrolled to the quote (a browser "text fragment").
// Longer quotes use their first and last words, because a quote can run across several page elements.
export function proofUrl(url, quote) {
  const words = quote.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return url;
  const code = (list) => encodeURIComponent(list.join(' ')).replace(/-/g, '%2D');
  const text = words.length > 7 ? `${code(words.slice(0, 3))},${code(words.slice(-3))}` : code(words);
  return `${url.split('#')[0]}#:~:text=${text}`;
}
