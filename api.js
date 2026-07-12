/* api.js — shared helpers for talking to the Open Library API
   and for managing the "Read Later" list in localStorage.
   Docs: https://openlibrary.org/developers/api
*/

const OL_BASE = "https://openlibrary.org";
const COVERS_BASE = "https://covers.openlibrary.org/b/id";
const READLATER_KEY = "marginalia:readlater";

/** Genre pill value -> Open Library subject slug */
const GENRE_SUBJECTS = {
  fantasy: "fantasy",
  scifi: "science_fiction",
  mystery: "mystery",
  romance: "romance",
  thriller: "thriller",
  horror: "horror",
  historical: "historical_fiction",
  biography: "biography",
  poetry: "poetry",
  philosophy: "philosophy",
  adventure: "adventure",
  classics: "classics"
};

function coverUrl(coverId, size = "M") {
  return coverId ? `${COVERS_BASE}/${coverId}-${size}.jpg` : null;
}

const SEARCH_FIELDS = "key,title,author_name,first_publish_year,cover_i,ratings_average,ratings_count,number_of_pages_median,subject,edition_count,ebook_access";

function normalizeDoc(doc) {
  return {
    id: doc.key, // e.g. "/works/OL45804W"
    title: doc.title,
    author: (doc.author_name && doc.author_name[0]) || "Unknown author",
    year: doc.first_publish_year || null,
    pages: doc.number_of_pages_median || null,
    coverId: doc.cover_i || null,
    rating: doc.ratings_average || null,
    ratingsCount: doc.ratings_count || 0,
    subjects: (doc.subject || []).slice(0, 25),
    editions: doc.edition_count || null,
    ebookAccess: doc.ebook_access || null
  };
}

/** Filter out noisy/administrative subject tags, keep genre-like ones */
const SUBJECT_NOISE = /(accessible book|protected daisy|in library|overdrive|large type|lending library|internet archive|open library staff|nyt:|=|:|^\d)/i;

function cleanSubjects(subjects, max = 6) {
  const seen = new Set();
  const out = [];
  for (const s of subjects || []) {
    if (!s || SUBJECT_NOISE.test(s)) continue;
    const key = s.trim();
    if (!key || seen.has(key.toLowerCase())) continue;
    seen.add(key.toLowerCase());
    out.push(key);
    if (out.length >= max) break;
  }
  return out;
}

/** fetch() wrapper that times out instead of hanging forever, and gives a readable error */
async function fetchJSON(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
    return await res.json();
  } catch (err) {
    if (err.name === "AbortError") {
      throw new Error("Open Library took too long to respond (timed out).");
    }
    // Most commonly a network/CORS failure, e.g. the page was opened via
    // file:// instead of a local server, or there's no internet connection.
    throw new Error("Couldn't reach Open Library. Serve this site over http:// (not file://) and check your connection.");
  } finally {
    clearTimeout(timer);
  }
}

/** Free-text search across all of Open Library */
async function searchBooks(query, limit = 20) {
  const url = `${OL_BASE}/search.json?q=${encodeURIComponent(query)}&limit=${limit}&fields=${SEARCH_FIELDS}`;
  const data = await fetchJSON(url);
  return (data.docs || []).map(normalizeDoc).filter(b => b.title);
}

/** Books in a given subject, optionally sorted (e.g. "rating", "new") */
async function booksBySubject(subject, limit = 20, sort = "rating") {
  const url = `${OL_BASE}/search.json?q=${encodeURIComponent(`subject:${subject}`)}&limit=${limit}&sort=${sort}&fields=${SEARCH_FIELDS}`;
  const data = await fetchJSON(url);
  let books = (data.docs || []).map(normalizeDoc).filter(b => b.title && b.coverId);

  // Some subjects sorted by rating skew toward obscure, cover-less entries.
  // If that leaves us with too little to show, fall back to unsorted results.
  if (books.length < 4 && sort) {
    const fallbackUrl = `${OL_BASE}/search.json?q=${encodeURIComponent(`subject:${subject}`)}&limit=${limit}&fields=${SEARCH_FIELDS}`;
    const fallbackData = await fetchJSON(fallbackUrl);
    books = (fallbackData.docs || []).map(normalizeDoc).filter(b => b.title && b.coverId);
  }

  return books;
}

/** Reading Log counts for a work: how many readers want to read / are reading / finished it */
async function getBookshelfCounts(workId) {
  try {
    const data = await fetchJSON(`${OL_BASE}${workId}/bookshelves.json`);
    const counts = data.counts;
    if (!counts) return null;
    const total = (counts.want_to_read || 0) + (counts.currently_reading || 0) + (counts.already_read || 0);
    if (!total) return null;
    return counts;
  } catch {
    return null;
  }
}

/** Full description text for a work, if available */
async function getWorkDescription(workId) {
  try {
    const data = await fetchJSON(`${OL_BASE}${workId}.json`);
    let desc = data.description;
    if (desc && typeof desc === "object") desc = desc.value;
    return desc || null;
  } catch {
    return null;
  }
}

/** Look a single work up by its id (used for deep links / recommendations) */
async function getWorkByKey(workId) {
  const results = await searchBooks(`key:${workId}`, 1);
  return results[0] || null;
}

/* ---------------- Read Later storage ---------------- */

function getSaved() {
  try {
    return JSON.parse(localStorage.getItem(READLATER_KEY)) || [];
  } catch {
    return [];
  }
}

function isSaved(id) {
  return getSaved().some(b => b.id === id);
}

function toggleSaved(book) {
  let list = getSaved();
  if (list.some(b => b.id === book.id)) {
    list = list.filter(b => b.id !== book.id);
  } else {
    list.push(book);
  }
  localStorage.setItem(READLATER_KEY, JSON.stringify(list));
  return list;
}