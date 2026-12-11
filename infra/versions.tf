terraform {
  required_version = ">= 1.10" # use_lockfile on S3, variables in backend and encryption

  required_providers {
    cloudflare = {
      source = "cloudflare/cloudflare"
      # v4 like the other lipelix stacks: v5 renames most resources, a deliberate migration.
      version = "~> 4.52"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.0"
    }
  }

  # State in an S3 bucket on Cloudflare R2; use_lockfile relies on R2's conditional PutObject. Credentials:
  # AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY of an R2 API token scoped to the bucket. Bucket and account come
  # in as variables (bootstrap.sh reads the bucket's values from infra/local.env).
  backend "s3" {
    bucket = var.state_bucket
    key    = "agedrop/terraform.tfstate"
    region = "auto"

    endpoints = {
      s3 = "https://${var.cloudflare_account_id}.r2.cloudflarestorage.com"
    }

    use_lockfile                = true
    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }

  # State and plans are encrypted before they leave the machine.
  encryption {
    key_provider "pbkdf2" "state" {
      passphrase = var.state_passphrase
    }

    method "aes_gcm" "state" {
      keys = key_provider.pbkdf2.state
    }

    state {
      method   = method.aes_gcm.state
      enforced = true
    }

    plan {
      method   = method.aes_gcm.state
      enforced = true
    }
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

provider "github" {
  owner = var.github_owner
  token = var.github_token
}
