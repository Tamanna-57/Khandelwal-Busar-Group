# Khandelwal Busar Group

The group website: Khandelwal Busar Industries, Metal Coatings (India) Ltd and
KBI Wires & Strips. Vite + GSAP for the page, a small Node server for the admin
panel.

```bash
npm install
cp .env.example .env.local    # optional; or pass ADMIN_PASSWORD on the command line
ADMIN_PASSWORD=choose-one npm run dev     # http://localhost:5173, admin at /admin
npm run build                  # production build into dist/
ADMIN_PASSWORD=choose-one npm start       # serve dist/ on $PORT (8080)
```

## The admin panel

`/admin` is a password-protected editor for the site's text and pictures,
built to work and look exactly like the MCIL site's admin (same layout,
controls, wording and colours), so one person can look after both sites with
one tool. Nothing in it needs the code: whoever has the password can rewrite
copy, add, remove and reorder list items (customer logos, companies, timeline
years, leadership) and upload photographs, and the change is live on the next
page load.

There are two ways in, as on MCIL:

- **The full editor** at `/admin`: a tab per part of the site, every field.
- **The in-page editor**: once signed in, the site itself shows a bar at the
  bottom. Turn on **Edit mode**, click any outlined text and type, or press
  **Change image** on a photo; then **Save**. Text on a button (a timeline year)
  is edited with a double-click; the hero headline opens a small box. **Full
  editor** in the bar goes to `/admin`.

The footer shows **Admin** to visitors, and **Edit site** and **Sign out** to a
signed-in admin.

### Signing in

Set `ADMIN_PASSWORD` on the server and go to `/admin`. There are no per-user
accounts: it is one shared password. With no password set the panel refuses
every login rather than falling back to a default, so a deployment that forgot
the variable is closed rather than open. After 10 wrong passwords from one
address, that address waits 15 minutes. A sign-in lasts seven days.

### What can be edited

| Tab                 | What's in it                                                                   |
| ------------------- | ------------------------------------------------------------------------------ |
| **Home**            | Hero (headline, intro, closing lines, numbers), About band, Customers (logos)  |
| **Companies**       | Each card: name, logos, headline, description, figures, photo, link             |
| **Our story**       | Each year of the timeline, its points, tags and picture                         |
| **Leadership**      | Each person: name, designation, portrait, qualification, full profile           |
| **Company details** | Tab title, search description, header button, footer email and phone           |

Each tab has **Save changes** and **Restore original**. Unsaved changes are
marked with a dot beside the tab name, and the browser warns before leaving
with any. Ctrl/⌘+S saves.

### How editing works

The copy in `src/content/defaults.js` is the baseline. What an admin saves is
stored separately, as an *override*, and merged over that baseline on every
request. Two things follow:

- A section nobody has edited keeps tracking the repo, so a change made in
  code still reaches the site.
- **Restore original** deletes a section's override and brings back exactly
  what the repo ships. Nothing is lost by experimenting.

Objects merge key by key; lists replace wholesale, because a list is something
an admin curates, and a cleverer merge would make deleting an item impossible.

The server writes the saved text into the HTML before sending it, so visitors
and search engines get the edited page directly. Everything typed in the panel
is treated as plain text, never as markup.

### Adding a new editable field

1. Give it a default in `src/content/defaults.js`.
2. Render it: in `src/main.js`, or as a `data-c` slot in `index.html` with a
   renderer in `src/content/slots.js`.
3. Describe it in `src/admin/schema.js`. The dashboard has no hand-written
   forms: it walks that description, so `{ type: "text", key: "...", label: "..." }`
   is all a new text box takes.
4. To make it editable in place on the page too, give the element that shows
   it `data-edit="section.path"` (or `data-edit-image` on an `<img>`).

Field types: `text`, `textarea`, `number`, `url`, `email`, `select`, `image`,
`strings` (a list of lines, edited one per line) and `list` (repeatable rows
with add, delete, copy and reorder).

### Pictures

JPG, PNG, WebP, AVIF, GIF or SVG, up to 8 MB (`MAX_IMAGE_MB`). Uploads get a
short random prefix so two files called `plant.jpg` never overwrite each other.
Uploaded SVGs are served with a sandboxing security policy, so a file with
script in it cannot run on the site.

### Where content is stored

| Backend            | Chosen when         | Content             | Uploads                                         |
| ------------------ | ------------------- | ------------------- | ----------------------------------------------- |
| **File** (default) | `GCS_BUCKET` unset  | `content/site.json` | `content/uploads/`, served at `/uploads/<name>` |
| **Cloud Storage**  | `GCS_BUCKET` set    | one bucket object   | `uploads/` in the bucket, as public URLs        |

The file backend needs a **persistent disk** (point `CONTENT_DIR` at it), so it
suits local development and servers with a volume. If the store is ever
unreachable or holds bad JSON, the site falls back to the copy in the repo and
logs why: a broken store degrades the site to its defaults rather than taking it
down.

Served by a static host alone (`dist/` on its own, without the server) the site
still works and shows the defaults, but there is no admin panel.

## Deploying to Cloud Run

The container serves the site and the admin panel; Cloud Storage holds
everything an admin saves, so the container stays stateless and a redeploy
never loses an edit.

**1. A bucket for the content.** Uploaded pictures are served to the public
straight from it, so it needs public read:

```bash
gcloud storage buckets create gs://BUCKET --location=asia-south1 \
  --uniform-bucket-level-access
```

```bash
gcloud storage buckets add-iam-policy-binding gs://BUCKET \
  --member=allUsers --role=roles/storage.objectViewer
```

**2. Build and deploy.** The service account the revision runs as needs
`roles/storage.objectAdmin` on that bucket; credentials come from it
automatically, so there is no key file to manage.

```bash
gcloud run deploy kbg-website --source . --region asia-south1 \
  --service-account SA@PROJECT.iam.gserviceaccount.com \
  --set-env-vars GCS_BUCKET=BUCKET \
  --set-secrets ADMIN_PASSWORD=kbg-admin-password:latest
```

Keep the password in Secret Manager rather than `--set-env-vars`, so it is not
readable from the service description.

### Environment variables

| Variable               | Required | What it does                                                     |
| ---------------------- | -------- | ---------------------------------------------------------------- |
| `ADMIN_PASSWORD`       | yes      | The shared admin password. Unset, the panel refuses every login. |
| `ADMIN_SESSION_SECRET` | no       | Signs the session cookie. Defaults to `ADMIN_PASSWORD`.          |
| `GCS_BUCKET`           | no       | Set: keep content and uploads in this bucket instead of on disk. |
| `GCS_PREFIX`           | no       | Path prefix inside the bucket. Default: the bucket root.         |
| `CONTENT_DIR`          | no       | File backend directory. Default `./content`.                     |
| `MAX_IMAGE_MB`         | no       | Largest picture upload. Default `8`.                             |
| `CONTENT_CACHE_MS`     | no       | Hold the last store read this long. Default `0`: always fresh.   |
| `PORT`                 | no       | Port to listen on. Cloud Run sets it; default `8080`.            |

## Code map

- `index.html`, `src/main.js`, `src/style.css`: the page
- `src/content/`: the editable content (`defaults.js`), merging and the
  server-rendered text slots
- `src/admin/`: the admin panel (`schema.js` describes every form) and the
  in-page editor (`editbar.js`, loaded only for a signed-in admin)
- `admin/`: the panel's two HTML pages
- `server/`: the Node server, login, storage backends and uploads
