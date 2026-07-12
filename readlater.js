document.getElementById("year") && (document.getElementById("year").textContent = new Date().getFullYear());

const savedGrid = document.getElementById("savedGrid");

function starsHTML(rating) {
  if (!rating) return "";
  const rounded = Math.round(rating);
  let out = "";
  for (let i = 1; i <= 5; i++) {
    out += `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="${i <= rounded ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
  }
  return out;
}

function cardHTML(book) {
  const cover = coverUrl(book.coverId, "M");
  return `
    <article class="book-card" data-id="${encodeURIComponent(book.id)}">
      <div class="book-cover">
        ${cover ? `<img src="${cover}" alt="Cover of ${book.title}" loading="lazy" />` : `<span class="cover-fallback">${book.title.slice(0, 2).toUpperCase()}</span>`}
        <button type="button" class="save-btn saved" data-remove="${encodeURIComponent(book.id)}" aria-label="Remove from Read Later">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"></path></svg>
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

function render() {
  const books = getSaved();
  savedGrid.innerHTML = books.length
    ? books.map(cardHTML).join("")
    : `<p class="empty-state">Your shelf is empty. <a href="index.html#collection">Browse the library</a> and tap the bookmark on any cover to save it here.</p>`;
}

savedGrid.addEventListener("click", (e) => {
  const removeBtn = e.target.closest("[data-remove]");
  if (removeBtn) {
    const id = decodeURIComponent(removeBtn.dataset.remove);
    const book = getSaved().find(b => b.id === id);
    if (book) toggleSaved(book);
    render();
    return;
  }
  const card = e.target.closest(".book-card");
  if (card) {
    const id = decodeURIComponent(card.dataset.id);
    window.location.href = `index.html?book=${encodeURIComponent(id)}`;
  }
});

const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", open);
});

render();