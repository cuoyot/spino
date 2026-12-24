# Developer journal comments

## Independent publication

Add a story under `docs/developer-journal/` with the next publication number and a permanent unique lowercase ID. Keep old IDs even if a title or translation changes. Stories can appear on the website between app releases. Carry the same source files forward to the next app build. Keep all previously shipped permalinks available.

For a new story on an existing site, run the following from the website checkout using Node 22.24 or later.

```sh
node scripts/site/build-site.mjs --journal-only
node --test tests/journal-comments.test.js tests/site-journal.test.js tests/site-download.test.js tests/site-seo.test.js
```

This updates the localized journal, comment assets, Worker allowlist and sitemap. It leaves the app, download manifests and release pages untouched. The full site build also regenerates these files. Publish the reviewed Worker and site together using [the deployment procedure](website-deployment.md). Use a checkout based on the live site to avoid bringing unrelated beta changes into a journal update.

## Local review

```sh
node scripts/review/journal.mjs
```

Open [the example story](http://127.0.0.1:5508/journal/feedback/#comments) and [the moderation queue](http://127.0.0.1:5508/journal-admin/). Submit a message, reload the article, approve it with a reply, then reload the article again. Repeat in another language to check the shared thread.

This loopback preview uses the same SQL migration, API and front end, a simulated Turnstile result and a disposable SQLite database. The preview signs in automatically with a per-process test credential and forgets all messages on exit. Never expose it via a public tunnel. Production contains no test credentials or verification override.

## First production activation

This is separate from the existing static asset deployment. Use the existing SPino account and Worker. Provisioning needs access to D1 and Turnstile. The normal Worker deployment login alone does not grant those permissions. Use the account dashboard if necessary.

1. Locate or create **spino-journal** in D1 with EU jurisdiction. Bind it as **JOURNAL_DB** in `wrangler.jsonc`. With appropriately scoped credentials the following command creates the database and updates the configuration. Run creation only once. If the database exists, use its UUID in the binding and reuse its data.

   ```sh
   npx --yes wrangler@4.151.3 d1 create spino-journal --jurisdiction eu --binding JOURNAL_DB --update-config
   npx --yes wrangler@4.151.3 d1 migrations apply JOURNAL_DB --remote
   ```

2. Create a managed Turnstile widget for `spinoapp.com`. Set **TURNSTILE_SITE_KEY** to the public site key. Keep **TURNSTILE_SECRET_KEY** private. Generate an independent **JOURNAL_ADMIN_TOKEN** using at least 32 random bytes encoded as hex in a password manager. Set all three as secrets on the existing Worker before deployment. Use private prompts or the Cloudflare dashboard. Never include secret values in URLs, source files, screenshots or chat. The site key alone is intentionally returned to readers.
3. Review the binding in the deployment commit. Check the dry run for both **ASSETS** and **JOURNAL_DB**. The API rejects new comments until all bindings are ready. The static article remains readable if the service fails. Keep the existing download and media routes.
4. Following authorized publication, verify the live Worker version, the public read route and a 401 for a moderation request without credentials. Test one submission with real verification, check that it stays private and remove the test item in moderation. Avoid posting synthetic content publicly.

## Moderation

Open `/journal-admin/` directly on the HTTPS site. Enter the moderator key. The panel retains the key in page memory and sends it only in the Authorization header. Sign out after use. Rotate the secret to invalidate an old key.

- **Pending** shows messages awaiting review across stories and languages. Check for personal details, spam and misleading aliases. **Publish** makes the message and any optional author reply visible. **Reject** moves the message to Hidden.
- **Published** allows editing or removing the author reply. **Hide** withdraws the whole message and its reply.
- **Hidden** allows restoring a message. **Delete** permanently removes the row and its reply from the active database after confirmation. Review removal requests sent to support@spinoapp.com and clear rejected messages periodically.
- **Refresh** reloads the queue. Concurrent changes require a refresh before retrying.

Public readers need no account. A submission stores its entry ID, page language, optional alias, text and submission time with moderation status and revision. The application does not store IP addresses, emails, device identifiers or challenge tokens in D1. Cloudflare handles the web request and verification. Turnstile loads only when submitting. All user content renders as plain text. The offline app opens a web page only when the reader chooses an external link.

## Moderator email

The Worker sends a Spanish alert from `diario@spinoapp.com` to `support@spinoapp.com` after each verified comment is saved. The alert contains only the entry ID, language and [moderation link](https://spinoapp.com/journal-admin/). Pending text, aliases, tokens and credentials stay out of email. The link still requires the moderator key.

Before activation, check [Cloudflare Email Service](https://developers.cloudflare.com/email-service/configuration/send-bindings/) for the existing account. Confirm that the sender domain is enabled for sending and that the support mailbox is a verified destination. Preserve existing inbound delivery and MX records. Check that the deployment includes the `JOURNAL_MAIL` send binding restricted to the support address, alongside `JOURNAL_DB` and `ASSETS`. No new database migration or API token is needed.

Run `node --test tests/journal-comments.test.js` with simulated mail before deployment. After deployment, verify a single pending submission against both the queue and the support inbox. Never publish test messages. The local review server omits the mail binding and sends no email.

Sending runs in the background. Temporary service or rate-limit errors get one retry after two seconds. Check Worker logs for `Journal moderation email failed` if delivery stops. The queue remains authoritative. Missed notices are not replayed.
