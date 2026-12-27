# Skills and Tooling

Recommendations are written by the reviewer (Gemini), the owner decides on them, and the developer (Claude) installs the ones that are accepted. Status values: `Proposed` · `Accepted` · `Installed` · `Rejected` · `Dropped`.

## Recommendations

| # | For | Skill / tool | What it does | Why now (feature / issue) | How to install | Status |
|---|---|---|---|---|---|---|
| 1 | Claude | Playwright MCP server (`@playwright/mcp`) | Lets Claude Code drive a live browser, click palette items, resize the room, run filler fixes, and inspect SVG/DOM and toast state directly. | Reproducing and verifying UI bugs **#13** (full-wall placement feedback), **#14** (room shrink clamping/warning), and **#15** (filler height and stray countertop sliver next to a fridge/tower), plus visual checks for **#5 phase C** elements. | `claude mcp add playwright npx @playwright/mcp@latest` ([github.com/microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)) | Installed |
| 2 | Claude | `PostToolUse` schema/test hook + `/handoff` command (`.claude/settings.json`, `.claude/commands/handoff.md`) | Runs `npm run gen:api` when `backend/app/schemas.py` is edited and runs `vitest run`, `tsc -b`, and `pytest` before handoff to `In review`. | **#5 phase C** adds new element categories (`dishwasher`, `trash`, `hood`, `end_panel`), cooktop fuel type, and fridge hinge fields across backend and frontend schemas plus 6 rules (R1/R3/R8/R10/R12/R16/R19); prevents schema drift and regressions while fixing **#13–#15**. | Add hook in `.claude/settings.json` and `.claude/commands/handoff.md` ([Claude Code Hooks](https://docs.anthropic.com/en/docs/claude-code/hooks), [Slash Commands](https://docs.anthropic.com/en/docs/claude-code/slash-commands)) | Installed |
| 3 | Gemini | Custom `/review` slash command (`.gemini/commands/review.toml`) | Defines a repeatable `/review` command that injects `git diff main...<branch>` and checks it against `PROJECT.md`, `FEATURES.md`, and `ISSUES.md`. | Initializes `.gemini/` in the repo so Gemini can review incoming branches for **UI bugs #13–#15** and **#5 phase C** in one command. | Create `.gemini/commands/review.toml` with a `prompt` using `!{git diff ...}` ([Gemini CLI Custom Commands](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/commands.md)) | Installed |

## Installed

What's set up today, so the reviewer doesn't recommend it again.

| For | Name | Scope | Notes |
|---|---|---|---|
| Claude | Built-in `/code-review`, `/simplify`, `/security-review`, `/run` | Claude Code built-in | Available in every session |
| Claude | AWS skills (`aws-*`, `launch-with-aws`, …) | User-level (`~/.claude/skills`) | Not relevant unless the deployment moves to AWS |
| Claude | Playwright MCP server `@playwright/mcp@0.0.84` | Project (`.mcp.json`) | Drives the local Chrome (`--browser chrome --isolated`). Version pinned on purpose; bump it deliberately. Approve the server once when Claude Code asks at session start. Use it only against the isolated copy (`CLAUDE.md` → Checking the app). |
| Claude | PostToolUse hook: regenerate API types | Project (`.claude/settings.json`) | After an Edit/Write of `backend/app/schemas.py`, regenerates `frontend/src/generated/openapi.json` and `api.ts`, and shows a message (including when it fails). Other files are ignored. |
| Claude | `/handoff` command | Project (`.claude/commands/handoff.md`) | Runs every check, updates the status to `In review`, writes the handoff and ends with "Ready for Gemini review". The full test run lives here rather than in the hook, so ordinary edits stay fast. |
| Gemini | `/review <branch>` command | Project (`.gemini/commands/review.toml`) | Injects `git diff main...<branch>` and walks through GEMINI.md job 2. |

## All available skills and tools

Full inventory of everything an agent can use when working in this repo, taken from the files on disk on 2026-12-05. Grouped by scope. "For" says which agent loads it: **Claude** (Claude Code), **Gemini** (Gemini CLI), **Antigravity** (the Antigravity agent / swarm). Only the project-level entries are part of this repo; the rest live on the owner's machine and are not version-controlled here.

### Project-level (in this repo)

| Name | Kind | For | Path | Description |
|---|---|---|---|---|
| `playwright` | MCP server | Claude | `.mcp.json` | `npx @playwright/mcp@0.0.84 --browser chrome --isolated`. Drives an isolated local Chrome to check the app. |
| Regenerate API types | `PostToolUse` hook (matcher `Write\|Edit`) | Claude | `.claude/settings.json` | When `backend/app/schemas.py` changes, runs `app.export_openapi` and `npm run gen:api` to refresh `frontend/src/generated/`. |
| `/handoff` | Slash command | Claude | `.claude/commands/handoff.md` | Runs every check and hands the current branch off for Gemini review (`CLAUDE.md` workflow step 4). |
| `/review <branch>` | Slash command | Gemini | `.gemini/commands/review.toml` | Reviews a branch's diff against `PROJECT.md`, `FEATURES.md` and `ISSUES.md` (`GEMINI.md` job 2). |
| `CLAUDE.md` / `GEMINI.md` | Agent instructions | Claude / Gemini (Antigravity loads `GEMINI.md` as a rule) | repo root | Role rules for the developer and the reviewer; both import `PROJECT.md`. |

There is no project-level `.agents/` folder, no project skills folder, and no Gemini MCP config in the repo.

### User-level: Claude Code

| Name | Kind | Path | Description |
|---|---|---|---|
| `/red-hat-cve-explainer` | Slash command | `~/.claude/commands/` | Explains a CVE using Red Hat's severity ratings and suggests an action. |
| `/red-hat-diagnostics` | Slash command | `~/.claude/commands/` | How to gather diagnostics for RHEL, OpenShift, Ansible, Satellite for Red Hat support. |
| `/red-hat-product-lifecycle` | Slash command | `~/.claude/commands/` | A Red Hat product's lifecycle and support phase. |
| `/red-hat-security-mcp-setup` | Slash command | `~/.claude/commands/` | Adds the Red Hat Security MCP server to a project. |
| `/red-hat-support-severity` | Slash command | `~/.claude/commands/` | Picks the right severity for a Red Hat support ticket. |
| AWS skills family (24 skills, listed below) | Skills | `~/.claude/skills/` | Same set as `~/.agents/skills/`. |
| Claude account skills: `built-in-browser`, `chrome-browser`, `computer-use`, `deep-research`, `docs`, `docx`, `google-workspace`, `import-memory`, `morning`, `pdf`, `pptx`, `skill-creator`, `xlsx` | Skills (synced from the Claude account) | `~/.claude/skills/synced/<id>/` | Browser and computer use, multi-source research, Office/PDF/Google file work, morning brief, memory import, and authoring new skills. Synced by the Claude apps; none are specific to this project. |
| `aws-mcp` | MCP server | `~/.claude.json` → `mcpServers` | `uvx mcp-proxy-for-aws@latest https://aws-mcp.us-east-1.api.aws/mcp`. A proxy to the AWS MCP endpoint, for AWS APIs and docs. Not used by this project. |
| `claude-plugins-official` | Plugin marketplace (registered) | `~/.claude/plugins/known_marketplaces.json` | Anthropic's official plugin marketplace. No plugin from it is enabled for this project. |

### User-level: shared AWS skills (`~/.agents/skills/` and `~/.claude/skills/`)

Loaded by Antigravity (from `~/.agents/skills/`) and Claude Code (from `~/.claude/skills/`). Not relevant unless the deployment moves to AWS.

| Skill | Description |
|---|---|
| `amazon-bedrock` | Bedrock models, Knowledge Bases (RAG), Agents, Guardrails, AgentCore. |
| `aws-ai-ml` | SageMaker model selection, fine-tuning, evaluation and endpoints. |
| `aws-auth` | Cognito user/identity pools and Amplify auth for web and mobile apps. |
| `aws-billing-and-cost-management` | Cost analysis, budgets, Savings Plans, right-sizing, pricing. |
| `aws-blocks` | Full-stack apps with the AWS Blocks infrastructure-from-code framework. |
| `aws-cdk` | Writing, deploying and troubleshooting CDK (TypeScript/Python). |
| `aws-cloudformation` | Writing, validating and debugging CloudFormation templates. |
| `aws-compute` | EC2 instances, Auto Scaling, AMIs, Systems Manager. |
| `aws-containers` | EKS, ECS, Fargate, ECR, Elastic Beanstalk. |
| `aws-database` | Routes to the right AWS database (Aurora, RDS, DynamoDB, …). |
| `aws-deployment` | CodePipeline, CodeBuild, CodeDeploy, CodeArtifact CI/CD. |
| `aws-iam` | IAM policies, roles, STS, Organizations gotchas. |
| `aws-messaging-and-streaming` | SQS, SNS, EventBridge, Kinesis, MSK, MQ. |
| `aws-networking` | Route 53, CloudFront, Transit Gateway, VPN, WAF, Shield. |
| `aws-observability` | CloudWatch logs, alarms, dashboards, X-Ray tracing. |
| `aws-sdk-js-v3-usage` | AWS SDK for JavaScript v3 patterns. |
| `aws-sdk-python-usage` | boto3 / botocore patterns. |
| `aws-sdk-swift-usage` | AWS SDK for Swift patterns. |
| `aws-security` | Security Hub, GuardDuty, Inspector, Macie, Detective, Security Lake. |
| `aws-serverless` | Lambda, API Gateway, Step Functions, EventBridge routing. |
| `aws-storage` | S3, EFS, FSx, EBS selection, cost and troubleshooting. |
| `aws-well-architected-review` | Well-Architected Framework review of a workload. |
| `launch-with-aws` | Migrates a web app (React, Vite, Next.js, …) to AWS. |
| `signing-in-to-aws` | `aws login` and fixing missing or expired credentials. |

### User-level: Gemini CLI

| Name | Kind | Path | Description |
|---|---|---|---|
| `aws-mcp` | MCP server | `~/.gemini/settings.json` → `mcpServers` | `uvx mcp-proxy-for-aws@latest https://aws-mcp.us-east-1.api.aws/mcp`. A proxy to the AWS MCP endpoint, for AWS APIs and docs. Not used by this project. |

There are no user-level Gemini skills, extensions or custom commands: `~/.gemini/skills/`, `~/.gemini/extensions/` and `~/.gemini/commands/` don't exist on this machine.

### Built-in: Antigravity (`~/.gemini/antigravity/builtin/skills/`)

| Skill | Folder | Description |
|---|---|---|
| `agy-customizations` | `agy-customizations/` | Guide to Antigravity customizations: skills, rules, plugins, hooks, MCP servers, and their load order. |
| `antigravity-guide` | `antigravity_guide/` | Quick reference for Antigravity: `agy` CLI, IDE, SDK, slash commands, keybindings. |
| `automation` | `automation/` | Designs a scheduled background automation (`/automation`). |
| `conversations` | `conversations/` | Lists, creates, renames, pins, archives or deletes Antigravity conversations over HTTP. |
| `generative_ui` | `generative_ui/` | Renders interactive HTML widgets, diagrams and charts in chat or as artifacts. |
| `mcp-app-development` | `mcp-app-development/` | Builds, packages and debugs MCP Apps (MCP tools with an interactive UI). |
| `migrate-agent-settings` | `migrate-agent-settings/` | Moves MCP servers, skills, commands and instructions from Claude Code, Codex, Cursor or Gemini CLI into an Antigravity plugin. |
| `migrate-workflows` | `migrate-workflows/` | Converts legacy workflows into skills and archives the old files. |
| `permissioned-github` | `permissioned-github/` | How to work with GitHub and ask the user for permission when the agent sandbox blocks a command. |
| `plugin` | `plugin/` | Installs, enables, disables or creates Antigravity plugins (`/plugin`). |
| `run-workflow` | `run-workflow/` | Writes and runs Python workflow scripts that fan work out to many agents. |
| `swarm` | `native_swarm/` | Runs a `/swarm`: several agents working in parallel on a shared message board (preview, uses a lot of quota). |
| `swarm_monitor` | `swarm_monitor/` | Only for the swarm's monitor worker: detects and breaks stalls. |
| `swarm_narrator` | `swarm_narrator/` | Only for the swarm's narrator worker. |
| `swarm_pane` | `swarm_pane/` | Only for the coordinator of an active `/swarm`: drives the swarm side pane. |
| `ui-plugin-navigation` | `ui-plugin-navigation/` | Shows a one-click pill to open a relevant UI plugin panel in the side pane. |

Antigravity also offers user slash commands `/goal`, `/compact`, `/schedule`, `/plan`, `/grill-me` and `/learn`.

## Change log

- 2026-11-06: File created.
- 2026-11-06: Added recommendations #1–#3 for UI bugs #13–#15 and feature #5 phase C.
- 2026-11-06: Owner accepted recommendations #1–#3.
- 2026-11-06: #1–#3 installed by the developer (see Installed). #2: the hook only regenerates the API types; the test run is in `/handoff`, not in the hook. #1: version pinned instead of `@latest`.
- 2026-12-05: Added "All available skills and tools": the full inventory by scope (project, user-level Claude, shared AWS skills, Gemini CLI, Antigravity built-in), with path and description for each. Recommendations and Installed are unchanged. Added the user-level `aws-mcp` MCP server (Claude and Gemini) after review.
