# Set up a Coolify server (generic guide)

This is a reusable outline for running your own preview and production sites with [Coolify](https://coolify.io), a self-hosted alternative to services like Heroku or Vercel. It does not describe any particular host, domain, or account.

## What you need

- A virtual private server (VPS) you control, with a public IPv4 address and enough RAM for Docker (8 GB is a comfortable start).
- A domain whose DNS you can edit (A / AAAA records, ideally a wildcard for preview hostnames).
- SSH access as a user who can run Docker.

## 1. Install Coolify

Follow the current official install instructions: <https://coolify.io/docs/get-started/installation>. The usual path is a single official install script on a clean Linux VPS, which installs Docker and the Coolify control UI. Prefer the documented command from the docs on the day you install; do not copy install snippets from random blogs.

After install, open the Coolify UI over HTTPS, create the admin account, and immediately enable automatic updates or plan a regular update cadence.

## 2. Point DNS at the server

- Create an A (and AAAA, if you have IPv6) record for the hostname that will serve the Coolify UI, or for a wildcard such as `*.example.com` that will cover preview apps.
- Wait until the records resolve before requesting certificates.
- If you use a CDN or DNS proxy (for example Cloudflare), decide up front whether certificates are issued on the origin or at the edge. Mixed setups are a common source of errors.

## 3. Connect a Git repository

In Coolify, create a Git source (GitHub App, deploy key, or similar). Grant access only to the repositories you intend to deploy. Never paste personal access tokens into chat, tickets, or the repository itself; store them in Coolify’s environment or secret store.

## 4. Create an application

For a typical static or containerized site:

1. Create a project, then an application/service from the Git repo and the branch you want.
2. Set the build pack or Dockerfile that the project already uses.
3. Map an HTTP port and a hostname.
4. Let Coolify issue a TLS certificate once DNS is correct.
5. Put configuration in environment variables, not in the Git tree.

## 5. Preview (staging) versus production

A safe workflow used in real work:

- Production stays on a stable branch and a dedicated Coolify service. Do not deploy experimental work there.
- Previews get their own Coolify service (or an isolated environment), a separate hostname, and `X-Robots-Tag: noindex, nofollow` plus a meta robots tag, so search engines do not treat them as the live site.
- Deploy a preview from a feature branch after tests pass. Verify the preview URL, then stop. Production deploy waits for an explicit approval.
- If production already serves special well-known paths (for example `/.well-known/`), a new web server config must not swallow those paths with a single-page-app catch-all. Add exact location rules for those paths before you cut over.

## 6. Hardening basics

- Closed registration / invite-only if the UI is on the public internet; restrict admin access by firewall or SSO if you can.
- Keep Docker, the host, and Coolify updated.
- Back up Coolify’s database and the volumes you care about on a schedule, and test a restore once.
- Drop unnecessary capabilities in Compose; run the site process as a non-root user where the image allows it.
- Do not commit `.env` files, private keys, or Coolify tokens to Git. Revoke any temporary API token after a scripted deploy.

## 7. A first deploy checklist

- [ ] DNS resolves to the server
- [ ] TLS certificate is valid
- [ ] The app returns HTTP 200 on the expected path
- [ ] Preview hostnames are noindexed
- [ ] Production service was not overwritten
- [ ] Secrets live in Coolify, not in the repo
- [ ] You know how to roll back to the previous image or commit

## Further reading

- Coolify documentation: <https://coolify.io/docs>
- Docker documentation: <https://docs.docker.com>
