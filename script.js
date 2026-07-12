document.getElementById("year") && (document.getElementById("year").textContent = new Date().getFullYear());

const bookGrid = document.getElementById("bookGrid");
const collectionTitle = document.getElementById("collectionTitle");
let currentBooks = [];
let activeGenre = "all";
let activeTab = "all";

/* ---------- Rendering ---------- */

function starsHTML(rating) {
  if (!rating) return "";
  const rounded = Math.round(rating);
  let out = "";
  for (let i = 1; i <= 5; i++) {
    out += `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="${i <= rounded ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
  }
  return out;
}

function badgeHTML(book) {
  if (!book.pages) return "";
  const epic = book.pages > 350;
  return `<span class="badge ${epic ? "epic" : "short"}">${epic ? "Epic Read" : "Short Read"}</span>`;
}

function bookCardHTML(book) {
  const saved = isSaved(book.id);
  const cover = coverUrl(book.coverId, "M");
  return `
    <article class="book-card" data-id="${encodeURIComponent(book.id)}">
      <div class="book-cover" ${!cover ? 'style="display:flex;align-items:center;justify-content:center;"' : ""}>
        ${cover ? `<img src="${cover}" alt="Cover of ${book.title}" loading="lazy" />` : `<span class="cover-fallback">${book.title.slice(0, 2).toUpperCase()}</span>`}
        <button type="button" class="save-btn ${saved ? "saved" : ""}" data-save="${encodeURIComponent(book.id)}" aria-label="Save for later">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="${saved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"></path></svg>
        </button>
      </div>
      <div class="book-info">
        <span class="book-title">${book.title}</span>
        <span class="book-author">${book.author}</span>
        ${book.rating ? `<span class="mini-rating">${starsHTML(book.rating)} <em>${book.rating.toFixed(1)}</em></span>` : ""}
      </div>
    </article>
  `;
}

function renderGrid(books) {
  currentBooks = books;
  const filtered = books.filter(b => {
    if (activeTab === "all") return true;
    if (activeTab === "short") return b.pages && b.pages <= 350;
    if (activeTab === "epic") return b.pages && b.pages > 350;
    return true;
  });

  bookGrid.innerHTML = filtered.length
    ? filtered.map(bookCardHTML).join("")
    : `<p class="empty-state">No books found here — try a different genre or search.</p>`;
}

async function loadCollection(label, fetcher) {
  collectionTitle.textContent = label;
  bookGrid.innerHTML = `<p class="empty-state">Loading books…</p>`;
  try {
    const books = await fetcher();
    if (!books.length) {
      bookGrid.innerHTML = `<p class="empty-state">No books found for this category. Try another genre or search term.</p>`;
      return;
    }
    renderGrid(books);
  } catch (err) {
    console.error("loadCollection failed:", err);
    bookGrid.innerHTML = `
      <p class="empty-state">
        ${err.message || "Couldn't load books right now."}<br />
        <button type="button" id="retryLoad" class="btn-outline" style="margin-top:10px;">Try again</button>
      </p>`;
    document.getElementById("retryLoad")?.addEventListener("click", () => loadCollection(label, fetcher));
  }
}

/* ---------- Genre pills ---------- */
document.getElementById("genrePills").addEventListener("click", (e) => {
  const btn = e.target.closest(".genre-pill");
  if (!btn) return;
  document.querySelectorAll(".genre-pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  activeGenre = btn.dataset.genre;

  if (activeGenre === "all") {
    loadCollection("Popular right now", () => booksBySubject("fiction", 15, "rating"));
  } else {
    const subject = GENRE_SUBJECTS[activeGenre];
    const label = btn.textContent;
    loadCollection(`${label} picks`, () => booksBySubject(subject, 15, "rating"));
  }
});

/* ---------- Tabs ---------- */
document.getElementById("tabGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  btn.classList.add("active");
  activeTab = btn.dataset.tab;
  renderGrid(currentBooks);
});

/* ---------- Search ---------- */
document.getElementById("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.getElementById("searchInput").value.trim();
  if (!q) return;
  document.getElementById("collection").scrollIntoView({ behavior: "smooth" });
  loadCollection(`Results for "${q}"`, () => searchBooks(q, 20));
});

/* ---------- Save toggling (event delegation) ---------- */
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-save]");
  if (!btn) return;
  e.stopPropagation();
  const id = decodeURIComponent(btn.dataset.save);
  const book = currentBooks.find(b => b.id === id) || modalCurrentBook;
  if (!book) return;
  toggleSaved(book);
  btn.classList.toggle("saved");
  btn.querySelector("svg").setAttribute("fill", btn.classList.contains("saved") ? "currentColor" : "none");
  syncModalSaveButton();
});

/* ---------- Mobile nav ---------- */
const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", open);
});

/* ---------- Book detail modal ---------- */
const modalBackdrop = document.getElementById("modalBackdrop");
const modalBody = document.getElementById("modalBody");
const modalClose = document.getElementById("modalClose");
let modalCurrentBook = null;

function summarize(text, maxLen = 320) {
  if (!text) return null;
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastPeriod = cut.lastIndexOf(". ");
  return (lastPeriod > 100 ? cut.slice(0, lastPeriod + 1) : cut) + "…";
}

function buyLink(book) {
  const q = encodeURIComponent(`${book.title} ${book.author} book`);
  return `https://www.google.com/search?tbm=shop&q=${q}`;
}

function readOnlineLink(book) {
  const openAccess = book.ebookAccess === "public" || book.ebookAccess === "borrowable";
  return openAccess ? `${"https://openlibrary.org"}${book.id}` : null;
}

async function openModal(book) {
  modalCurrentBook = book;
  modalBackdrop.classList.add("open");
  document.body.style.overflow = "hidden";

  const cover = coverUrl(book.coverId, "L");
  const saved = isSaved(book.id);
  const readLink = readOnlineLink(book);
  const tags = cleanSubjects(book.subjects);

  modalBody.innerHTML = `
    <a href="#" class="back-link" id="backToLibrary">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>
      Back to library
    </a>
    <div class="modal-grid">
      <div class="modal-cover">
        ${cover ? `<img src="${cover}" alt="Cover of ${book.title}" />` : `<div class="cover-fallback large">${book.title.slice(0, 2).toUpperCase()}</div>`}
      </div>
      <div class="modal-info">
        <div class="modal-meta-row">
          ${badgeHTML(book)}
          ${book.rating ? `<span class="rating-row">${starsHTML(book.rating)} <strong>${book.rating.toFixed(1)}</strong> <span class="muted">(${book.ratingsCount})</span></span>` : ""}
        </div>
        <h1 id="modalTitle">${book.title}</h1>
        <dl class="modal-facts">
          <div><dt>Author</dt><dd>${book.author}</dd></div>
          ${book.year ? `<div><dt>Published</dt><dd>${book.year}</dd></div>` : ""}
          ${book.pages ? `<div><dt>Pages</dt><dd>${book.pages}</dd></div>` : ""}
          ${book.editions ? `<div><dt>Editions</dt><dd>${book.editions}</dd></div>` : ""}
        </dl>
        ${tags.length ? `<div class="tag-row">${tags.map(t => `<span class="tag-pill">${t}</span>`).join("")}</div>` : ""}
        <div class="modal-actions">
          <button type="button" class="btn-outline" data-save="${encodeURIComponent(book.id)}" id="modalSaveBtn">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="${saved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"></path></svg>
            ${saved ? "Saved to Read Later" : "Add to Read Later"}
          </button>
          <a class="btn-primary" href="${buyLink(book)}" target="_blank" rel="noopener">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
            Buy this book
          </a>
          ${readLink ? `
          <a class="btn-outline" href="${readLink}" target="_blank" rel="noopener">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7v14"></path><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"></path></svg>
            Read on Open Library
          </a>` : ""}
          <button type="button" class="btn-outline" id="shareBtn" aria-label="Copy link to this book">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="m8.6 13.5 6.8 4"></path><path d="m15.4 6.5-6.8 4"></path></svg>
            <span id="shareLabel">Share</span>
          </button>
        </div>
      </div>
    </div>

    <div class="modal-section" id="statsSection" style="display:none;">
      <h3>Reader activity</h3>
      <div class="stats-row" id="statsRow"></div>
    </div>

    <div class="modal-section">
      <h3>Overview</h3>
      <p id="modalDescription" class="muted">Loading summary…</p>
    </div>

    <div class="modal-section" id="recSection" style="display:none;">
      <h3>You might also like</h3>
      <div class="rec-row" id="recRow"></div>
    </div>
  `;

  document.getElementById("backToLibrary").addEventListener("click", (e) => { e.preventDefault(); closeModal(); });

  document.getElementById("shareBtn").addEventListener("click", async () => {
    const url = `${window.location.origin}${window.location.pathname}?book=${encodeURIComponent(book.id)}`;
    const label = document.getElementById("shareLabel");
    try {
      await navigator.clipboard.writeText(url);
      label.textContent = "Copied!";
    } catch {
      label.textContent = url;
    }
    setTimeout(() => { label.textContent = "Share"; }, 2000);
  });

  // Description
  const desc = await getWorkDescription(book.id);
  const descEl = document.getElementById("modalDescription");
  descEl.textContent = summarize(desc) || "No overview available for this title yet.";
  descEl.classList.remove("muted");

  // Reader activity stats
  getBookshelfCounts(book.id).then(counts => {
    if (!counts) return;
    const statsSection = document.getElementById("statsSection");
    const statsRow = document.getElementById("statsRow");
    statsRow.innerHTML = `
      <div class="stat-box"><strong>${counts.want_to_read || 0}</strong><span>Want to read</span></div>
      <div class="stat-box"><strong>${counts.currently_reading || 0}</strong><span>Currently reading</span></div>
      <div class="stat-box"><strong>${counts.already_read || 0}</strong><span>Finished</span></div>
    `;
    statsSection.style.display = "";
  });

  // Recommendations — only shown if we actually find related titles
  const subject = tags[0] || book.subjects[0];
  if (subject) {
    try {
      const recs = (await booksBySubject(subject, 8, "rating")).filter(b => b.id !== book.id).slice(0, 5);
      if (recs.length) {
        const recSection = document.getElementById("recSection");
        const recRow = document.getElementById("recRow");
        recRow.innerHTML = recs.map(r => `
          <button type="button" class="rec-card" data-id="${encodeURIComponent(r.id)}">
            ${r.coverId ? `<img src="${coverUrl(r.coverId, "S")}" alt="Cover of ${r.title}" />` : `<div class="cover-fallback small">${r.title.slice(0,2).toUpperCase()}</div>`}
            <span>${r.title}</span>
          </button>
        `).join("");
        recRow.querySelectorAll(".rec-card").forEach(card => {
          card.addEventListener("click", () => {
            const id = decodeURIComponent(card.dataset.id);
            const target = recs.find(r => r.id === id);
            if (target) openModal(target);
          });
        });
        recSection.style.display = "";
      }
    } catch {
      // Silently skip — no recommendations section shown at all.
    }
  }
}

function syncModalSaveButton() {
  const modalSaveBtn = document.getElementById("modalSaveBtn");
  if (!modalSaveBtn || !modalCurrentBook) return;
  const saved = isSaved(modalCurrentBook.id);
  modalSaveBtn.classList.toggle("saved", saved);
  modalSaveBtn.querySelector("svg").setAttribute("fill", saved ? "currentColor" : "none");
  modalSaveBtn.lastChild.textContent = saved ? "Saved to Read Later" : "Add to Read Later";
}

function closeModal() {
  modalBackdrop.classList.remove("open");
  document.body.style.overflow = "";
  modalCurrentBook = null;
}

modalClose.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => { if (e.target === modalBackdrop) closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

bookGrid.addEventListener("click", (e) => {
  if (e.target.closest("[data-save]")) return;
  const card = e.target.closest(".book-card");
  if (!card) return;
  const id = decodeURIComponent(card.dataset.id);
  const book = currentBooks.find(b => b.id === id);
  if (book) openModal(book);
});

/* ---------- Deep link support (?book=/works/OLxxxxW) ---------- */
async function checkDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const bookId = params.get("book");
  if (!bookId) return;
  const book = await getWorkByKey(bookId);
  if (book) openModal(book);
}

/* ---------- Init ---------- */
loadCollection("Popular right now", () => booksBySubject("fiction", 15, "rating")).then(checkDeepLink);