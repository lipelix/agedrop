# The documentation (docs/, built by VitePress) on doc.agedrop.dev, in its own Pages project like the app and the
# landing page. CI uploads it directly (.github/workflows/deploy-docs.yml).

locals {
  docs_host = "doc.${var.domain}"
}

resource "cloudflare_pages_project" "docs" {
  account_id        = local.account_id
  name              = "agedrop-docs"
  production_branch = "main"
}

resource "cloudflare_record" "docs" {
  zone_id = data.cloudflare_zone.agedrop.id
  name    = "doc"
  type    = "CNAME"
  content = cloudflare_pages_project.docs.subdomain
  proxied = true
  comment = "agedrop documentation (Cloudflare Pages project agedrop-docs), managed in lipelix/agedrop infra/"
}

resource "cloudflare_pages_domain" "docs" {
  account_id   = local.account_id
  project_name = cloudflare_pages_project.docs.name
  domain       = local.docs_host

  depends_on = [cloudflare_record.docs]
}
