/** Where facts and files come from: this Lexicon, or a team library shown through it at /team/NAME/. */
export const BASE = location.pathname.match(/^\/team\/[\w-]+(?=\/)/)?.[0] || '';
