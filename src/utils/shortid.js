// Base62 encoding for incremental IDs + nanoid fallback for collision-free generation.
const { customAlphabet } = require("nanoid");
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const nano = customAlphabet(ALPHABET, 7); // 62^7 ≈ 3.5 trillion combos

function base62Encode(num) {
  if (num === 0) return "0";
  let s = "";
  while (num > 0) {
    s = ALPHABET[num % 62n] + s;
    num = num / 62n;
  }
  return s;
}

module.exports = {
  generate: () => nano(),
  base62Encode: (n) => base62Encode(BigInt(n)),
};
