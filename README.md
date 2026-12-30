# HA Blood MCP Server

Connect AI assistants to Home Assistant through MCP, with separate access and approvals for each one. Requires Home Assistant OS on ARM64 or x86-64 with Supervisor 2026.10.2 or newer. No custom component or Home Assistant restart is needed.

**Before installing:** the app requests the Supervisor **Manager** role to read CPU, memory and job status. Manager grants the app broad privileges. Read [permissions and connection security](mcp_ha_blood/DOCS.md#administrator-access). The host port starts disabled.

## Install

[![Add HA Blood to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fmsmps%2Fha-blood-mcp)

Confirm **Add**, find **HA Blood** in the app store and choose **Install**.

If the button doesn’t open Home Assistant, go to **Settings → Apps → App store → ⋮ → Repositories** and add `https://github.com/msmps/ha-blood-mcp`. Search for **HA Blood** and choose **Install**.

Open the app’s **Documentation** tab and follow [Connect your first assistant](mcp_ha_blood/DOCS.md). Set port 9587, start the app and create a read-only agent.

## Update

Back up HA Blood, then choose **Update** on its app page. Uninstalling can remove your agents and recovery data. [Check your connection after updating](mcp_ha_blood/DOCS.md#update-ha-blood).

## Help

If something isn't working, start with [Troubleshooting](mcp_ha_blood/DOCS.md#troubleshooting). It covers connection problems, refused assistants and missing approval requests. Still stuck? See [what to send when you ask for help](mcp_ha_blood/DOCS.md#get-help). Keep your token to yourself.

## Keep it private

The app accepts private network connections without a device list, and HTTP does not encrypt tokens. A translated address can stand for several devices. Keep the port private and revoke unused agents.

## Contribute

The [Blood source](src/) and [web panel](mcp_ha_blood/panel.html) live alongside the installable app. See [Contributing](CONTRIBUTING.md) to run the tests and rebuild both binaries. The [SDK reference](SDK.md) covers search, Lua functions and approvals.

## Licence

HA Blood is distributed under the [MIT licence](LICENSE). The app includes [Blood](mcp_ha_blood/BLOOD-LICENSE.txt) and retains the [original MCP template notice](mcp_ha_blood/LICENSE.template). See [third-party notices](mcp_ha_blood/THIRD-PARTY-NOTICES.md) for bundled components.
