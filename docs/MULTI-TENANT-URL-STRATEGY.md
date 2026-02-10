# ZentroSuite Multi-Tenant URL Strategy — Deep Market Analysis

## Executive Summary

After researching 15+ multi-product SaaS companies, AWS/Azure architecture guides, SSL certificate constraints, and deployment platform limitations, here is a complete business + technical analysis of the 3 URL strategies available to ZentroSuite.

---

## Your Context

- **Parent brand**: ZentroSuite (`zentrosuite.com`)
- **Product 1**: HireOS (AI recruiting platform)
- **Product 2**: WorkMark (workforce management)
- **Both products are multi-tenant** — each has multiple company/org customers

---

## The 3 Options

| # | Pattern | Example URL |
|---|---------|-------------|
| A | **Path-based tenancy** | `hireos.zentrosuite.com/acme/dashboard` |
| B | **Nested subdomain tenancy** | `acme.hireos.zentrosuite.com/dashboard` |
| C | **Flat subdomain tenancy** (old) | `acme.zentrosuite.com/dashboard` — ❌ ruled out (conflicts between products) |

---

## Part 1: How the Industry Actually Does It

### Category 1: Multi-Product Suites (Most relevant to you)

| Company | Products | URL Pattern | Model |
|---------|----------|-------------|-------|
| **Atlassian** | Jira, Confluence, Trello | `acme.atlassian.net/jira`, `acme.atlassian.net/wiki` | Tenant subdomain → product as path |
| **Freshworks** | Freshdesk, Freshsales, Freshservice | `acme.myfreshworks.com` → product switcher | Tenant subdomain → unified portal |
| **Zoho** | CRM, Books, People, 45+ apps | `crm.zoho.com` (product subdomain) → org selected via session/ID | Product subdomain → tenant via session |
| **HubSpot** | Marketing, Sales, Service Hub | `app.hubspot.com/contacts/12345678` | Single domain → tenant ID in path |
| **Google Workspace** | Gmail, Drive, Docs | `mail.google.com`, `drive.google.com` | Product subdomain → tenant via auth |
| **Rippling** | HR, IT, Finance | `app.rippling.com` | Single domain → tenant via auth |

### Category 2: Single-Product Recruiting Competitors

| Company | URL Pattern | Model |
|---------|-------------|-------|
| **Greenhouse** | `app.greenhouse.io` (recruiter), `boards.greenhouse.io/company` (public) | Single domain → tenant via auth |
| **HireVue** | `app.hirevue.com` | Single domain → tenant via auth |
| **Lever** | `hire.lever.co` (recruiter), `jobs.lever.co/company` (public) | Single domain → tenant via auth/path |
| **Workday** | `wd5.myworkday.com/company` | Single domain → tenant in path |

### Category 3: Modern B2B SaaS (Path-based trend)

| Company | URL Pattern |
|---------|-------------|
| **GitHub** | `github.com/org/repo` |
| **Linear** | `linear.app/company/...` |
| **Notion** | `notion.so/team-name/...` |
| **Figma** | `figma.com/files/team/...` |
| **Vercel** | `vercel.com/team-name/...` |
| **Slack** | `app.slack.com/client/TEAM_ID/...` |

---

## Part 2: The Two Viable Patterns for ZentroSuite

### Pattern A: Product Subdomain + Tenant Path (RECOMMENDED)

```
hireos.zentrosuite.com/acme/dashboard
hireos.zentrosuite.com/acme/jobs
hireos.zentrosuite.com/acme/candidates
workmark.zentrosuite.com/acme/dashboard
```

**Who does this?** HubSpot, Workday, GitHub, Linear, Notion, Figma, Vercel

### Pattern B: Product Subdomain + Tenant Subdomain (Nested)

```
acme.hireos.zentrosuite.com/dashboard
acme.hireos.zentrosuite.com/jobs
acme.workmark.zentrosuite.com/dashboard
```

**Who does this?** Azure (`acme.blob.core.windows.net`), some enterprise infra tools

---

## Part 3: Business Analysis

### Branding & Perception

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Brand hierarchy clarity** | ✅ Clear: ZentroSuite → HireOS → Company | ⚠️ Company name comes first, product identity gets buried |
| **Product brand strength** | ✅ `hireos.zentrosuite.com` is always visible | ❌ `acme.hireos.zentrosuite.com` — HireOS is in the middle, less prominent |
| **Enterprise perception** | ✅ Modern, clean (GitHub/Linear pattern) | ⚠️ Looks complex, 4-level domain feels "old school" |
| **Customer vanity** | ⚠️ Company name is in path, not prominent | ✅ Company name is the subdomain — feels "owned" |
| **Marketing/SEO** | ✅ Single domain builds authority | ❌ Authority split across infinite subdomains |
| **Shareability** | ✅ `hireos.zentrosuite.com/acme` is clean | ⚠️ `acme.hireos.zentrosuite.com` is long |

### Enterprise Sales Impact

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **SSO/SAML configuration** | ✅ Single ACS URL for all tenants | ⚠️ Each tenant has different origin — complicates IdP config |
| **IT security review** | ✅ One domain to whitelist | ❌ Wildcard domain whitelisting needed — some IT teams resist |
| **Compliance (SOC2, GDPR)** | ✅ Simpler — single origin | ⚠️ More complex — multiple origins |
| **Custom domains (future)** | ✅ Easy to add later as premium feature | ✅ Also possible but more DNS complexity |

### Cross-Selling Between Products

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Unified navigation** | ✅ Product switcher can link `hireos.zentrosuite.com/acme` ↔ `workmark.zentrosuite.com/acme` seamlessly | ⚠️ `acme.hireos.zentrosuite.com` → `acme.workmark.zentrosuite.com` — different origins, auth doesn't carry over |
| **Shared auth session** | ✅ Set cookie on `.zentrosuite.com` — works across product subdomains | ⚠️ Works but requires careful cookie domain scoping |
| **Unified billing portal** | ✅ `zentrosuite.com/acme/billing` — natural | ⚠️ Where does billing live? `acme.zentrosuite.com/billing`? Adds another subdomain pattern |

---

## Part 4: Technical Analysis

### SSL/TLS Certificates

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Certs needed** | 1 wildcard: `*.zentrosuite.com` | 1 wildcard `*.zentrosuite.com` + separate wildcards per product: `*.hireos.zentrosuite.com`, `*.workmark.zentrosuite.com` |
| **Cost** | ~$0 (Let's Encrypt) to ~$100/yr | Need Multi-Domain Wildcard SSL ($150-500/yr) OR multiple separate wildcards |
| **Renewal complexity** | Low — one cert | High — multiple certs, each needs separate validation |
| **Key limitation** | None | ⚠️ `*.zentrosuite.com` does NOT cover `acme.hireos.zentrosuite.com` — this is a 2nd-level subdomain. You MUST get a separate `*.hireos.zentrosuite.com` wildcard |

### DNS Configuration

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **DNS records** | 2 A/CNAME records: `hireos.zentrosuite.com`, `workmark.zentrosuite.com` | 2 wildcard records: `*.hireos.zentrosuite.com`, `*.workmark.zentrosuite.com` |
| **New tenant onboarding** | Zero DNS changes — just a DB row | Zero DNS changes (wildcard covers it) |
| **New product launch** | 1 new DNS record | 1 new DNS record + 1 new wildcard SSL cert |

### Deployment (Netlify/Vercel/Cloudflare)

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Netlify** | ✅ Simple — one site per product, custom domain | ⚠️ Wildcard subdomains supported on Pro plan ($19/mo) but nested wildcards (`*.hireos.zentrosuite.com`) require manual SSL setup |
| **Vercel** | ✅ Simple — one project per product | ⚠️ Wildcard domains supported on Pro ($20/mo) but nested wildcards need custom cert |
| **Cloudflare Pages** | ✅ Simple | ⚠️ Nested wildcard support is limited |
| **Self-hosted (VPS)** | ✅ Standard nginx config | ✅ Wildcard nginx config — works fine |

### Authentication & Cookies

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Cookie scope** | ✅ Cookie on `hireos.zentrosuite.com` — single origin, simple | ⚠️ Cookie must be set on `.hireos.zentrosuite.com` to share across tenant subdomains |
| **Cross-product auth** | ✅ Set cookie on `.zentrosuite.com` — shared across `hireos.*` and `workmark.*` | ✅ Same — but cookie domain hierarchy is deeper |
| **Supabase Auth** | ✅ Single Supabase project, single origin — just works | ⚠️ Supabase auth redirect URLs need wildcard patterns — may need custom config |
| **CORS** | ✅ No CORS issues — same origin | ⚠️ Each tenant subdomain is a different origin — CORS headers needed |

### React Router Implementation

| Factor | Path-based (A) | Nested Subdomain (B) |
|--------|----------------|---------------------|
| **Routing** | `/:orgSlug/dashboard`, `/:orgSlug/jobs` — standard React Router | Read `window.location.hostname`, extract tenant — then normal routes |
| **Complexity** | Low — just a route param | Medium — hostname parsing + route matching |
| **Link generation** | `/${orgSlug}/jobs/123` — trivial | Need to construct full URLs with subdomain for cross-tenant links |

---

## Part 5: Challenges & Risks for Each Approach

### Path-based (A) — Challenges

| Challenge | Severity | Mitigation |
|-----------|----------|------------|
| **Route collision** — `/:orgSlug` could clash with `/login`, `/platform-admin` | Medium | Reserve system routes: `/login`, `/platform-admin`, `/interview`, `/status`. Validate org slugs against reserved list |
| **Org slug in every URL** | Low | Use React context to inject orgSlug automatically. Users bookmark their org URL |
| **"Less premium" perception** | Low | GitHub, Linear, Notion all use this — it's the modern standard. Nobody thinks GitHub is "less premium" |
| **Tenant switching** | Low | Dropdown in nav → changes path prefix. Simple |
| **Deep linking** | Low | All links naturally include org context |

### Nested Subdomain (B) — Challenges

| Challenge | Severity | Mitigation |
|-----------|----------|------------|
| **SSL certificate complexity** | 🔴 High | Need separate `*.hireos.zentrosuite.com` wildcard. Multi-Domain Wildcard SSL or separate certs per product |
| **Deployment platform limitations** | 🔴 High | Netlify/Vercel nested wildcard support is limited. May need self-hosted or Cloudflare with custom certs |
| **CORS configuration** | 🟡 Medium | Every tenant subdomain is a different origin. Need `*.hireos.zentrosuite.com` in CORS headers |
| **Supabase Auth redirect** | 🟡 Medium | Need wildcard redirect URL patterns in Supabase dashboard |
| **Cookie management** | 🟡 Medium | Must explicitly set cookie domain to `.hireos.zentrosuite.com` |
| **Local development** | 🟡 Medium | Need to configure `/etc/hosts` or use tools like `nip.io` for local subdomain testing |
| **Enterprise IT whitelisting** | 🟡 Medium | IT teams need to whitelist `*.hireos.zentrosuite.com` — some orgs resist wildcards |
| **URL length** | 🟡 Low | `acme.hireos.zentrosuite.com` is 30+ chars before any path |

---

## Part 6: Future-Proofing (Product #3, #4, ...)

### Path-based (A) — Adding a new product

1. Create `newproduct.zentrosuite.com` DNS record
2. Deploy new SPA
3. Done. Same SSL wildcard covers it.

**Effort: ~30 minutes**

### Nested Subdomain (B) — Adding a new product

1. Create `*.newproduct.zentrosuite.com` wildcard DNS
2. Get new SSL wildcard cert for `*.newproduct.zentrosuite.com`
3. Configure deployment platform for new wildcard
4. Set up CORS for new origin pattern
5. Update Supabase auth redirect URLs
6. Deploy new SPA

**Effort: ~2-4 hours + cert provisioning time**

---

## Part 7: The Atlassian Model (Closest to your situation)

Atlassian is the **most directly comparable** company to ZentroSuite:
- Multiple products (Jira, Confluence, Trello, Bitbucket)
- All multi-tenant
- Single parent brand

**Their URL structure:**
```
acme.atlassian.net/jira      → Jira for Acme
acme.atlassian.net/wiki      → Confluence for Acme
```

This is **tenant subdomain + product path** — a 3rd pattern you could consider:
```
acme.zentrosuite.com/hireos/dashboard
acme.zentrosuite.com/workmark/dashboard
```

### Why I DON'T recommend the Atlassian model for you (yet):

1. **Atlassian has massive brand recognition** — customers know what `atlassian.net` means. ZentroSuite is building brand recognition; you need product names prominent.
2. **Atlassian can afford wildcard SSL/DNS infra** — they self-host everything. You're likely on Netlify/Vercel.
3. **Atlassian's products share a single codebase/deployment** — yours are separate SPAs.
4. **This model makes sense at scale (50+ products)** — with 2 products, product subdomains are cleaner.

**However**, if ZentroSuite grows to 5+ products and wants a truly unified experience, you could migrate to this model later. Path-based (A) is the easiest to migrate FROM.

---

## Final Recommendation

### Go with **Option A: Path-based tenancy**

```
hireos.zentrosuite.com/acme/dashboard
hireos.zentrosuite.com/acme/jobs/123
hireos.zentrosuite.com/acme/candidates

workmark.zentrosuite.com/acme/dashboard

# Public pages (no org prefix)
hireos.zentrosuite.com/interview/:token
hireos.zentrosuite.com/status/:token

# Platform admin (no org prefix)
hireos.zentrosuite.com/platform-admin/...

# Auth (no org prefix)
hireos.zentrosuite.com/login
```

### Why (TL;DR):

1. **It's what modern SaaS does** — GitHub, Linear, Notion, HubSpot, Workday
2. **Zero infrastructure complexity** — 1 SSL cert, 2 DNS records, standard deployment
3. **Supabase auth just works** — single origin, no CORS, no wildcard redirects
4. **Cross-product auth is trivial** — cookie on `.zentrosuite.com`
5. **Adding product #3 takes 30 minutes**, not hours
6. **Enterprise-friendly** — single domain to whitelist, simple SSO config
7. **Easiest to migrate FROM** if you ever want to switch to Atlassian model later
8. **Your recruiting competitors do this** — Greenhouse, HireVue, Lever all use single-domain + auth-based tenancy

### The one thing nested subdomains give you that paths don't:

**Tenant vanity** — `acme.hireos.zentrosuite.com` feels like "Acme's portal." But this is a **nice-to-have**, not a business driver. And you can always offer **custom domains** as a premium feature later (`hire.acme.com` → CNAME to `hireos.zentrosuite.com/acme`).

---

## Implementation Roadmap (if you approve Option A)

1. **Update React Router** — Add `/:orgSlug` prefix to all org-scoped routes
2. **Create tenant resolution hook** — `useTenantSlug()` reads from URL params
3. **Reserve system routes** — `/login`, `/platform-admin`, `/interview`, `/status`
4. **Add org slug validation** — Check slug against `organizations` table
5. **Update all internal links** — Prefix with org slug
6. **Update Supabase auth redirect** — Single origin, no changes needed
7. **DNS setup** — Point `hireos.zentrosuite.com` to deployment
