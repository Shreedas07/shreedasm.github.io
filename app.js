
(() => {
  "use strict";

  const profileForm = document.querySelector("#profile-form");
  const jobForm = document.querySelector("#job-form");
  const profileFields = ["name", "email", "summary", "experience", "skills", "education"];
  const profileStorageKey = "careercraft.profile.v1";
  const apiStorageKey = "careercraft.apiBase.v1";
  const profileState = document.querySelector("#saved-state");
  const apiSettingsForm = document.querySelector("#api-settings-form");
  const apiBaseInput = document.querySelector("#api-base-url");
  const apiStatus = document.querySelector("#api-status");
  const searchStatus = document.querySelector("#search-status");
  const generateStatus = document.querySelector("#generate-status");
  const results = document.querySelector("#job-results");
  const docsOutput = document.querySelector("#documents-output");
  const cvCard = document.querySelector("#cv-card");
  const coverCard = document.querySelector("#cover-card");
  const cvOutput = document.querySelector("#cv-output");
  const coverOutput = document.querySelector("#cover-output");

  function apiBase() {
    return (localStorage.getItem(apiStorageKey) || "").replace(/\/+$/, "");
  }

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("error", isError);
  }

  function readForm(form, names) {
    return Object.fromEntries(names.map((name) => [name, form.elements.namedItem(name).value.trim()]));
  }

  function saveProfile() {
    localStorage.setItem(profileStorageKey, JSON.stringify(readForm(profileForm, profileFields)));
    profileState.textContent = "Saved in this browser";
  }

  function loadProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem(profileStorageKey) || "{}");
      for (const name of profileFields) {
        profileForm.elements.namedItem(name).value = typeof saved[name] === "string" ? saved[name] : "";
      }
    } catch (error) {
      console.warn("Could not load the saved profile.", error);
    }
  }

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch(`${apiBase()}${path}`, {
      ...options,
      headers,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
    return payload;
  }

  function makeJobCard(job) {
    const card = document.createElement("article");
    card.className = "job-card";

    const top = document.createElement("div");
    top.className = "job-card-top";
    const titleBlock = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = job.title || "Untitled role";
    const company = document.createElement("p");
    company.className = "job-company";
    company.textContent = job.company || "Company not listed";
    titleBlock.append(title, company);
    top.append(titleBlock);

    const meta = document.createElement("div");
    meta.className = "job-meta";
    for (const label of [job.location, job.job_type, job.source]) {
      if (!label) continue;
      const item = document.createElement("span");
      item.textContent = label;
      meta.append(item);
    }

    const summary = document.createElement("p");
    summary.className = "job-summary";
    summary.textContent = job.summary || "Open the listing to see the full role details.";

    const actions = document.createElement("div");
    actions.className = "job-actions";
    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "text-button";
    selectButton.textContent = "Use for my application";
    selectButton.addEventListener("click", () => {
      jobForm.elements.namedItem("title").value = job.title || "";
      jobForm.elements.namedItem("company").value = job.company || "";
      jobForm.elements.namedItem("description").value = job.description || job.summary || "";
      document.querySelector("#documents").scrollIntoView({ behavior: "smooth" });
    });
    actions.append(selectButton);

    if (job.url) {
      const link = document.createElement("a");
      link.href = job.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View listing ↗";
      actions.append(link);
    }

    card.append(top, meta, summary, actions);
    return card;
  }

  async function submitSearch(event) {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("query").trim();
    if (!query) return;

    results.replaceChildren();
    setStatus(searchStatus, "Searching public job listings…");

    try {
      const payload = await request(`/api/jobs?query=${encodeURIComponent(query)}`);
      for (const job of payload.jobs || []) results.append(makeJobCard(job));
      setStatus(searchStatus, payload.jobs?.length ? `${payload.jobs.length} listing(s) found.` : "No matching listings found. Try a broader search.");
    } catch (error) {
      setStatus(searchStatus, `${error.message} Check the backend URL and try again.`, true);
    }
  }

  async function submitScrape(event) {
    event.preventDefault();
    const url = new FormData(event.currentTarget).get("url").trim();
    if (!url) return;

    results.replaceChildren();
    setStatus(searchStatus, "Checking the public career page and its robots.txt…");

    try {
      const payload = await request("/api/scrape", {
        method: "POST",
        body: JSON.stringify({ url }),
      });
      for (const job of payload.jobs || []) results.append(makeJobCard(job));
      setStatus(searchStatus, payload.jobs?.length ? `${payload.jobs.length} potential listing(s) collected from ${payload.source}.` : `No job links were found on ${payload.source}.`);
    } catch (error) {
      setStatus(searchStatus, error.message, true);
    }
  }

  // This function is now correctly at the top level.
  async function saveAndTestApi(event) {
    event.preventDefault();
    const raw = apiBaseInput.value.trim().replace(/\/+$/, "");

    if (!raw) {
      localStorage.removeItem(apiStorageKey);
      setStatus(apiStatus, "Saved. The app will use the current site's origin.");
      return;
    }

    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      setStatus(apiStatus, "Enter a valid backend URL.", true);
      return;
    }

    const localHttpHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

    if (!["https:", "http:"].includes(parsed.protocol) || (parsed.protocol === "http:" && !localHttpHosts.has(parsed.hostname))) {
      setStatus(apiStatus, "Use an HTTPS backend URL (HTTP is allowed only for localhost).", true);
      return;
    }

    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
      setStatus(apiStatus, "The backend URL must not contain credentials, a query, or a fragment.", true);
      return;
    }

    localStorage.setItem(apiStorageKey, parsed.origin + parsed.pathname.replace(/\/+$/, ""));
    setStatus(apiStatus, "Testing backend connection…");

    try {
      const health = await request("/api/health");
      setStatus(apiStatus, health.ai_configured ? "Connected. Job search and AI drafts are available." : "Connected. Job search is available; AI drafts need backend AI_API_KEY setup.");
    } catch (error) {
      setStatus(apiStatus, `URL saved, but connection failed: ${error.message}`, true);
    }
  }

  async function generate(mode, button) {
    if (!document.querySelector("#ai-consent").checked) {
      setStatus(generateStatus, "Please confirm the AI-provider data sharing notice before generating.", true);
      return;
    }

    const profile = readForm(profileForm, profileFields);
    const job = readForm(jobForm, ["title", "company", "description"]);

    if (!profile.name || (!profile.experience && !profile.summary)) {
      setStatus(generateStatus, "Add your name and some experience or a professional summary to your profile first.", true);
      return;
    }

    if (!job.title || !job.company || !job.description) {
      setStatus(generateStatus, "Add a job title, company, and description before generating.", true);
      return;
    }

    button.disabled = true;
    setStatus(generateStatus, "Drafting your documents…");

    try {
      const payload = await request("/api/generate", {
        method: "POST",
        body: JSON.stringify({ mode, profile, job }),
      });

      cvCard.hidden = !payload.cv;
      coverCard.hidden = !payload.cover_letter;

      if (payload.cv) cvOutput.value = payload.cv;
      if (payload.cover_letter) coverOutput.value = payload.cover_letter;

      docsOutput.hidden = false;
      setStatus(generateStatus, "Draft ready. Review all details and edit before using it.");
    } catch (error) {
      setStatus(generateStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  function downloadDocument(kind) {
    const text = kind === "cv" ? cvOutput.value : coverOutput.value;
    if (!text.trim()) return;

    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = kind === "cv" ? "cv-draft.txt" : "cover-letter-draft.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  loadProfile();
  apiBaseInput.value = apiBase();

  apiSettingsForm.addEventListener("submit", saveAndTestApi);
  profileForm.addEventListener("input", saveProfile);
  document.querySelector("#search-form").addEventListener("submit", submitSearch);
  document.querySelector("#scrape-form").addEventListener("submit", submitScrape);

  document.querySelector("#generate-cv").addEventListener("click", (event) => generate("cv", event.currentTarget));
  document.querySelector("#generate-cover").addEventListener("click", (event) => generate("cover_letter", event.currentTarget));
  document.querySelector("#generate-both").addEventListener("click", (event) => generate("both", event.currentTarget));

  document.querySelectorAll("[data-download]").forEach((button) => {
    button.addEventListener("click", () => downloadDocument(button.dataset.download));
  });
})();
