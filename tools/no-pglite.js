// Cloudflare-ზე ჩაშენებული ბაზა (PGlite) არ მუშაობს: DATABASE_URL-ის გარეშე საიტი ამბობს, რომ ბაზა არ აქვს
export class PGlite { constructor() { throw new Error('no_database'); } }
