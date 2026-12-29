# Rebuilds the state from Cloudflare and GitHub when it starts empty, as it did when the state moved to its encrypted
# bucket. Every id is looked up by name with the apply token, so nothing here goes stale. While the resources are in
# the state these blocks do nothing.

data "cloudflare_record" "import" {
  for_each = {
    app  = local.app_host
    docs = local.docs_host
    site = var.domain
    www  = "www.${var.domain}"
  }

  zone_id  = data.cloudflare_zone.agedrop.id
  hostname = each.value
  type     = "CNAME"
}

data "cloudflare_rulesets" "redirects" {
  zone_id = data.cloudflare_zone.agedrop.id

  filter {
    kind  = "zone"
    phase = "http_request_dynamic_redirect"
  }
}

import {
  to = cloudflare_pages_project.app
  id = "${local.account_id}/agedrop-app"
}

import {
  to = cloudflare_pages_domain.app
  id = "${local.account_id}/agedrop-app/${local.app_host}"
}

import {
  to = cloudflare_record.app
  id = "${data.cloudflare_zone.agedrop.id}/${data.cloudflare_record.import["app"].id}"
}

import {
  to = cloudflare_pages_project.site
  id = "${local.account_id}/agedrop-site"
}

import {
  to = cloudflare_record.site
  id = "${data.cloudflare_zone.agedrop.id}/${data.cloudflare_record.import["site"].id}"
}

import {
  to = cloudflare_pages_domain.site
  id = "${local.account_id}/agedrop-site/${var.domain}"
}

import {
  to = cloudflare_pages_project.docs
  id = "${local.account_id}/agedrop-docs"
}

import {
  to = cloudflare_record.docs
  id = "${data.cloudflare_zone.agedrop.id}/${data.cloudflare_record.import["docs"].id}"
}

import {
  to = cloudflare_pages_domain.docs
  id = "${local.account_id}/agedrop-docs/${local.docs_host}"
}

import {
  to = cloudflare_record.www
  id = "${data.cloudflare_zone.agedrop.id}/${data.cloudflare_record.import["www"].id}"
}

import {
  to = cloudflare_ruleset.redirects
  id = "zone/${data.cloudflare_zone.agedrop.id}/${one(data.cloudflare_rulesets.redirects.rulesets).id}"
}

import {
  to = github_actions_secret.cloudflare_api_token
  id = "${var.github_repo}:CLOUDFLARE_API_TOKEN"
}

import {
  to = github_actions_variable.cloudflare_account_id
  id = "${var.github_repo}:CLOUDFLARE_ACCOUNT_ID"
}
