# CareerCraft

CareerCraft is a small, static GitHub Pages app with a Python-standard-library API. It searches Remotive's public remote-job feed, collects potential job links from public company career pages, and drafts tailored CVs and cover letters using an OpenAI-compatible chat-completions API.

## Run locally

```sh
python3 backend/server.py
```

In another terminal, serve the repository root over HTTP:

```sh
python3 -m http.server 8001
```

Open `http://localhost:8001` and enter `http://localhost:8000` in the **Backend service URL** field, then choose **Save & test**.

For AI drafts, set `AI_API_KEY` before starting the API. Optional backend settings are `AI_MODEL` (defaults to `gpt-4o-mini`), `AI_BASE_URL` (defaults to `https://api.openai.com/v1`), `CORS_ORIGINS`, `HOST`, and `PORT`. Never put the provider key in frontend code or commit it.

## Deploy

The static frontend can be published from the repository root with GitHub Pages. The `render.yaml` blueprint describes a separate API service; create it in Render and provide `AI_API_KEY` as a secret environment variable. Set `CORS_ORIGINS` to the exact frontend origin. After deployment, enter the service URL (for example `https://YOUR-SERVICE.onrender.com`) in the **Backend service URL** field and choose **Save & test**. The setting is stored only in that browser. The service URL must be HTTPS.

## Data and collection notes

- The profile is saved in browser local storage. It is sent to the configured AI provider only after the user checks the explicit consent box and requests document generation.
- The Remotive endpoint supplies remote job listings. A career-page collection request accepts public HTTPS pages only, checks the site's `robots.txt`, limits page size, and rejects local/private network destinations.
- Career-page collection only identifies likely job links; it does not bypass sign-in, paywalls, or anti-bot controls. Confirm each listing on the employer's website.
- CV and cover-letter drafts are not fact-checked. Verify all claims and edit them before use.

## Tests

```sh
python3 -m unittest discover -s tests
```
