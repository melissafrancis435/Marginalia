document.getElementById("year") && (document.getElementById("year").textContent = new Date().getFullYear());

const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");

/* Map conversational keywords to Open Library subjects */
const KEYWORD_SUBJECTS = [
  { keywords: ["cozy", "comfort", "warm", "gentle"], subject: "fiction", note: "something cozy" },
  { keywords: ["mystery", "whodunit", "detective"], subject: "mystery", note: "a mystery" },
  { keywords: ["thriller", "suspense", "tense"], subject: "thriller", note: "a thriller" },
  { keywords: ["fantasy", "magic", "dragon"], subject: "fantasy", note: "a fantasy read" },
  { keywords: ["scifi", "sci-fi", "space", "future", "robot"], subject: "science_fiction", note: "some sci-fi" },
  { keywords: ["romance", "love story"], subject: "romance", note: "a romance" },
  { keywords: ["horror", "scary", "creepy"], subject: "horror", note: "something spooky" },
  { keywords: ["history", "historical"], subject: "historical_fiction", note: "a historical read" },
  { keywords: ["biography", "memoir", "true story"], subject: "biography", note: "a biography" },
  { keywords: ["poetry", "poem"], subject: "poetry", note: "some poetry" },
  { keywords: ["philosophy", "meaning"], subject: "philosophy", note: "something philosophical" },
  { keywords: ["adventure", "journey", "quest"], subject: "adventure", note: "an adventure" },
  { keywords: ["classic", "classics"], subject: "classics", note: "a classic" }
];

function addMessage(html, sender) {
  const div = document.createElement("div");
  div.className = `chat-msg ${sender}`;
  div.innerHTML = html;
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function respondTo(userText) {
  const lower = userText.toLowerCase();
  const match = KEYWORD_SUBJECTS.find(k => k.keywords.some(w => lower.includes(w)));

  if (!match) {
    addMessage(
      `That sounds interesting! Try mentioning a genre or mood — "cozy", "mystery", "fantasy", "sci-fi", "romance" — and I'll pull a real suggestion from the library.`,
      "bot"
    );
    return;
  }

  addMessage(`Looking for ${match.note}…`, "bot");

  try {
    const results = await booksBySubject(match.subject, 10, "rating");
    if (!results.length) {
      addMessage(`Hmm, I couldn't find anything for ${match.note} right now. Try another genre?`, "bot");
      return;
    }
    const pick = results[Math.floor(Math.random() * results.length)];
    const cover = coverUrl(pick.coverId, "S");
    addMessage(`
      <div class="chat-suggestion">
        ${cover ? `<img src="${cover}" alt="Cover of ${escapeHTML(pick.title)}" />` : ""}
        <div>
          <strong>${escapeHTML(pick.title)}</strong>
          <span>${escapeHTML(pick.author)}</span>
          <a href="index.html?book=${encodeURIComponent(pick.id)}">View book →</a>
        </div>
      </div>
    `, "bot");
  } catch {
    addMessage(`I had trouble reaching the library just now — mind trying again?`, "bot");
  }
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  addMessage(escapeHTML(text), "user");
  chatInput.value = "";
  respondTo(text);
});

const navToggle = document.getElementById("navToggle");
const navLinks = document.getElementById("navLinks");
navToggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", open);
});