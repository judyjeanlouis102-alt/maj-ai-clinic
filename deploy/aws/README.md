# MAJClinic AWS migration — staging preparation only

This branch does not provision, deploy, create an account, accept any agreement, migrate patient records, or transmit a claim. Read `docs/aws-migration-plan.md` before any future resource creation.

The supplied CloudFormation template is a single-instance, no-inbound-access synthetic rehearsal. It is intentionally not a clinical production configuration. The deployment requires explicit paid-resource authorization, an account with MFA and the correct AWS services/region, and review of exact costs. Both other managed Supabase projects remain untouched.
