# Connect your first assistant

Start by asking which lights are on. You can try this without giving your assistant permission to change anything.

Use Home Assistant Supervisor 2026.10.2 or later. If the panel returns 503 after startup, check for Supervisor updates and restart HA Blood. The panel stays closed if it cannot verify that Supervisor restricts access to administrators.

## Set up the connection

1. Open **Settings → Apps → HA Blood → Configuration → Network**. Turn on **Show disabled ports**, enter **9587** beside **9587/tcp** and save. Start or restart HA Blood. Enable **Start on boot**.
2. Choose **Open Web UI → Check connection**. If you see **Finish connection setup**, follow the instructions there first.
3. Choose the address the computer running your assistant can reach. Use the table below.
4. Open the test link on that computer. If you see `ok`, you’re ready. The test page never needs a password or token.

| Where does your assistant run? | Choose | Address |
| --- | --- | --- |
| On a computer that stays on your trusted home network | Home only | Check the suggested local IP or enter it yourself, for example `192.168.1.20`. |
| On a laptop you take away from home | Home & away | Enter the Home Assistant device’s Tailscale IP. Keep Tailscale connected on both devices. |
| Behind an HTTPS gateway you already manage | Custom HTTPS | Use the gateway address for HA Blood. |

For the first two options, use the numeric IPv4 address. A name ending in `.local` can point to an IPv6 address the app can’t use.

## Give one assistant access

1. Choose **Create agent**. Give it the name of your assistant and keep **Read only**. Check the server address. Home Assistant sets the port under **Configuration → Network**.
2. Choose **Create agent** again. Copy the configuration before leaving the panel. The token is a password and you’ll see it only once.
3. Paste the configuration into your assistant’s MCP settings. If it asks for separate fields, use **Copy URL** from **Check connection** and **Token only → Copy token**. See the instructions for [Codex](#connect-codex) or [T3 Code](#connect-t3-code).
4. Ask “Which lights are on?” Refresh **Agents** in HA Blood. A time under **Last used** confirms the assistant connected.

Create a separate agent for each assistant. That way you can disconnect one without affecting the others. If you don’t have the address yet, leave it blank and choose **Create with token only**.

## Keep the connection safe

The app uses HTTP with a bearer token. On a LAN, someone monitoring traffic can read your token and home data, so use only a trusted network. For encrypted remote access, connect straight to the Home Assistant device’s Tailscale address and limit tailnet access to trusted devices.

Never forward the port through your router. Turning off the host port does not stop other apps on Home Assistant’s internal network from connecting with a valid token. Stop the app or revoke the agent to cut access. Anyone who can reach it with a valid token can use that agent’s permissions. A proxy or gateway can hide the original network address, so a public gateway must authenticate clients itself.

Leaving the panel hides the one-time token. If you missed it, choose **Manage → Token and access → Replace token** and update the assistant. If Home Assistant ends your session, reopen the panel as an administrator.

Agent data lives in the app’s private storage. Restarting keeps agents. Uninstalling the app can delete them.

## Connect Codex

1. In **Check connection**, enter and test the address, then expand **Connect Codex → Copy TOML**.
2. Add the section to `~/.codex/config.toml`. If it already exists, change only its URL. To test a second server, give the new section and environment variable different names.
3. Create a read-only agent and choose **Token only**.
4. Set `HA_BLOOD_TOKEN` to that token in the environment that starts Codex. A desktop app may not share your shell’s environment. Restart Codex and ask it to read `sun.sun`.

The TOML contains no secret.

## Connect T3 Code

Set this up in the T3 environment whose computer can reach HA Blood. Servers added under **Settings → Tools → MCP servers** are shared with agents in that environment.

1. In **Check connection**, test the address from the computer running T3 and choose **Copy URL**. Create a read-only agent named `T3` and choose **Token only**.
2. In T3, choose **Settings → Tools → MCP servers → Add server → URL**. Name it `ha-blood`, paste the URL and leave client registration on **Automatic**.
3. Choose **Add header**, enter `Authorization` and check **Secret**. Set the value to `Bearer `, one space, then the token. Keep the token out of the URL, chat and screenshots. Choose **Add server**.
4. Start a new thread. Ask it to use only `ha-blood`, run `search` with query `access`, then run `execute` with `return states["sun.sun"]`.
5. In HA Blood, refresh **Agents** and check **Last used**. **Uses headers** in T3 only confirms that the configuration was saved.

If T3 lists `ha_blood` under **Found in your agents**, you can choose **Add** there instead. The imported header refers to `HA_BLOOD_TOKEN`. Keep the reference if the T3 environment has that variable. Otherwise check **Secret** and replace the whole header value. Register the connection only once.

If the tools are missing, start another new thread. On a Mac, also check **System Settings → Privacy & Security → Local Network** for T3 Code and the process running the MCP client. A working browser or `curl` request does not show that the agent has that permission.

## Change the server address

The address belongs to the assistant’s computer, not your phone. If the computer stays put, moving your phone between Wi-Fi and mobile data changes nothing.

To move from **Home only** to **Home & away**, test the Tailscale address, choose **Copy URL** and replace the URL in your assistant once. Keep the same token. HA Blood never forwards a token to a different address.

With the host port disabled, only **Token only** is available. Save the token, set the port, restart HA Blood, then copy the URL from **Check connection**.

The panel checks that an address is in the right range. It cannot tell which computer will connect or who owns the address, so test and verify it before sharing a token.

## Use an existing HTTPS gateway

Choose **Check connection → Custom HTTPS** only if you already manage a secure gateway. **Home only** and **Home & away** need none. The panel generates settings locally. It does not create a tunnel or check who owns the hostname.

1. Use a dedicated hostname such as `https://mcp.example.com`. Route it privately to HA Blood’s mapped HTTP port over a trusted network. Never forward the port on your router or expose the admin panel.
2. Protect the route before making it reachable. Allow `/health` and `/mcp`. Disable caching and preserve request methods, the Authorization header, MCP session headers and streaming responses.
3. For **Cloudflare Tunnel**, configure a [published application](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) with a Cloudflare Access **Service Auth** policy. Give your assistant a [service token](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) to send as `CF-Access-Client-Id` and `CF-Access-Client-Secret` on every request, alongside the HA Blood token. If your assistant cannot send these headers, use Tailscale.
4. Enter the hostname or HTTPS address, optionally ending in `/mcp`. HA Blood adds `https://` to a bare hostname.
5. Connect a read-only agent first and check **Last used** changes after it reads a sensor. Keep the old connection until the new one works.

A browser may show an Access challenge or denial when only service tokens are allowed. Test from the authorized assistant and keep the policy on.

Add gateway credentials in the assistant’s own settings, never in the HA Blood panel or in version control. Field names vary between assistants. A JSON client needs all three headers:

```json
{
  "mcpServers": {
    "ha-blood": {
      "url": "https://mcp.example.com/mcp",
      "headers": {
        "Authorization": "Bearer <HA_BLOOD_TOKEN>",
        "CF-Access-Client-Id": "<CF_ACCESS_CLIENT_ID>",
        "CF-Access-Client-Secret": "<CF_ACCESS_CLIENT_SECRET>"
      }
    }
  }
}
```

For Codex, keep the values in the environment that starts it:

```toml
[mcp_servers.ha_blood]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "HA_BLOOD_TOKEN"
env_http_headers = { "CF-Access-Client-Id" = "CF_ACCESS_CLIENT_ID", "CF-Access-Client-Secret" = "CF_ACCESS_CLIENT_SECRET" }
```

Your regular remote Home Assistant URL does not reach this app, and Home Assistant’s built-in `/api/mcp` is a separate tool set. The assistant must be able to send its own HA Blood token. Never enter Home Assistant credentials in the address field.

## Change what an agent can do

Choose **Manage** beside an agent to change its access, hide entities or domains, replace its token or revoke it. New requests use the updated permissions immediately. A program already running may finish with its previous permissions.

| Access | What the agent can do |
| --- | --- |
| **Read only** | See devices and sensors. Change nothing. |
| **Device control** | Also turn lights, switches and fans on or off, dim lights, adjust media volume and set the thermostat. |
| **Administrator** | All available SDK functions, including settings, CPU and memory, when there are no exclusions. Sensitive changes need approval. |

Agents see every entity by default. Under **Hide devices and sensors**, enter entity IDs or domains such as `lock.*, sensor.private`. Searching for `access` tells the agent whether exclusions apply. Only administrators can view the exclusion list in the panel.

## Approvals

**Switches follow the same rules as lights.** If a smart plug powers a heater or router, hide it under **Manage → Hide devices and sensors** before granting control. An exclusion blocks both reading and control.

**Device control** and **Administrator** can operate one entity at a time without asking by default. A group entity can affect several devices. To review every device action, open **Manage → Approvals** and turn on **Require approval for every device action**. Choose **Home Assistant only** if you want a Home Assistant administrator to decide each time.

| Where should we ask for approval? | Behavior |
| --- | --- |
| **Assistant when available** | Asks through an MCP form if the assistant supports it. Otherwise review in HA Blood. |
| **Home Assistant only** | A Home Assistant administrator decides. Use this if you do not trust the assistant to ask you. |
| **Assistant only** | Blocks elevated requests if the assistant cannot show forms. |

With the default, the assistant reports your answer, so an assistant or anyone holding its token can approve non-critical changes, such as calendar edits. Choose **Home Assistant only** to prevent that.

Critical actions, including scene and dashboard writes, always need a Home Assistant administrator. For these reviews the app tries to send a persistent notification inside Home Assistant, not a phone push. Open the panel, check the agent, operation and arguments, then choose **Deny** or **Approve once**. The notification cannot authorize anything.

**Time to respond** defaults to one minute. The assistant may disconnect sooner. Each agent can have one request waiting. If it expires, the connection closes or you change the agent’s access first, retry from the assistant. Approval covers only the exact action shown. Replacing or revoking a token cancels its pending requests.

Switching to **Read only** keeps the saved approval settings. Review them before restoring control. After upgrading from an older version, check the device approval checkbox, approval method and timeout.

## Administrator access

Use **Administrator** only for an assistant you trust. It can read sensitive data, including configuration and camera images, and request protected changes. Adding any exclusion limits it to Device control and disables whole-home functions and metrics. The panel then shows **Restricted control**. Removing every exclusion restores full access.

HA Blood requests the Supervisor **Manager** role at installation. [Supervisor grants this role broad privileges](https://github.com/home-assistant/supervisor/blob/main/supervisor/api/middleware/security.py), including management operations. This raises the impact of an app compromise even if every agent is read-only. HA Blood keeps the Supervisor token inside the app, exposes only fixed metrics and job status reads to unrestricted Administrators and blocks direct app management through the SDK.

On hosts with AppArmor, Home Assistant loads a custom profile. After startup the server can read its panel, use its private data and use IPv4 networking. The profile limits executable files and filesystem access, not what the Supervisor token can do. Keep Protection mode on.

## Recent activity

Choose the refresh button beside **Agents** to see when each assistant was last used. **Manage → Recent activity** shows the latest 20 events, newest first. A failed call can mean an unavailable function, an invalid request or a denied permission.

History stores the time, type of action and outcome, never tokens, code, arguments or device responses. Replacing a token keeps it. Revoking an agent deletes it. Recent usage is saved about every 15 seconds, so an unexpected shutdown can lose the latest events.

## Copy agent settings

1. On the source agent, save pending edits, then choose **Manage → Export saved settings → Copy settings**. To copy several agents, first select **Include all saved agents** (shown when there are at least two). If automatic copy fails, copy the selected text yourself.
2. In the destination panel, choose **Create agent → Import settings**, paste the unchanged text and choose **Review settings**. For a group, pick one agent and choose **Review settings** again. Never paste a token or MCP configuration.
3. Check the name, access, exclusions and approvals. Use a unique name in the same app. When changing homes, check entity IDs: an exclusion for a renamed entity no longer matches, and removing an Administrator’s last exclusion restores full access.
4. Choose **Create agent** to issue a new token. Test it before revoking the original. To add the next agent, paste the same text again.

The export holds permission and approval settings, including entity names, so keep it private and import only trusted text. It excludes tokens, activity, pending requests, backups, network settings and addresses. Import never overwrites an agent. Older panels import one agent at a time.

## Ask for things

Ask your assistant to search for `guide` for a first example, a task such as `turn on light` or `cpu ram`, or a function name such as `ha.entities.list` to see its arguments. Search `access` to check the agent’s permissions. An empty search lists permitted functions.

Unrestricted Administrators get a compact list. They can search `*` for all argument hints, or `edit automation`, `edit script`, `edit scene`, `edit dashboard` or `edit energy` to learn how to read a configuration and check for changes before saving. Searching never runs anything.

### CPU, memory and jobs

These need an unrestricted Administrator. Run each line in its own `execute` call.

```lua
return ha.system.stats()
return ha.apps.stats()
return ha.apps.stats{id="core_ssh"}
```

The first returns Core and Supervisor samples. The second samples running apps, up to 16; on larger installations request one app slug at a time. Each sample holds CPU percentage, memory in bytes and memory percentage.

`return ha.jobs.status{}` lists the newest 16 top-level Supervisor jobs. Use `return ha.jobs.status{id="..."}` to check one again. A missing job may have expired. Verify the result before repeating an operation.

### Thermostats

Use your Home Assistant temperature unit with `climate.set_temperature`. **Device control** accepts one setpoint of 16–26 °C or 61–79 °F. HA Blood checks the unit for each request, shows it in the review and checks it again before an approved change runs. A changed or unavailable unit cancels the request.

### Calendar and energy

Calendar functions need a loaded calendar integration, such as Local Calendar, and an Administrator. Try “List my calendars, then show events on the Demo calendar for next week.” Search `calendars` for the calls. Get an event’s UID with `calendar.events` before updating or deleting it, and check the date, calendar and event in the approval.

For energy preferences, have the assistant read `ha.energy.get{versioned=true}` and pass the revision when saving. For a first setup, use Home Assistant or save with `if_revision="missing"`. If settings changed during approval, read them again before deciding to retry.

## Edit configurations

- **New record.** For an automation, script, scene, dashboard configuration or Energy setup, ask the assistant to save with `if_revision="missing"` and look for that condition in the approval. HA Blood stops if the record exists or the read fails. For dashboards this checks the contents at the path. It does not register a dashboard.
- **Existing record.** Ask it to read with `versioned=true` and pass that revision as `if_revision` on the save, delete or dashboard clear, using the same dashboard path. HA Blood checks again after approval and stops if it changed. Without a revision the edit is unconditional. A change can still land between the final check and the write, so keep a backup of important configurations.

### Change one dashboard card

Ask an Administrator agent to read the card with `ha.dashboards.get`, a one-based `path` and `versioned=true`, then use `ha.dashboards.patch` with that revision and the narrowest path. For example, `{"views",1,"cards",2,"title"}` selects the title of the second card on the first view.

A patch replaces an existing value by default. To insert a card, use `op="insert"` with the card as `value`. To remove one, use `op="remove"` with no value. Both need a path ending in `"cards"` and the card position. Inserting shifts later cards along, and one past the last card appends.

Check the dashboard, path and new value before approving. Home Assistant saves the whole dashboard, so avoid simultaneous edits and keep a backup. A revision conflict needs a fresh read.

## Undo a dashboard change

HA Blood saves the previous contents before each approved dashboard save, patch, clear or restore. Ask an unrestricted Administrator agent to list `ha.dashboards.backups` with the same `url_path` as the edit (omit it for the default dashboard). Pick a backup by time and ID, then ask it to restore with the current revision, or `if_revision="missing"` if the contents were cleared. Restoring replaces all dashboard contents.

The five latest distinct versions are shared across all dashboards and agents. They can contain sensitive card settings and are stored unencrypted in the app’s private data, so protect Home Assistant backups that include the app. Removing the app and its data removes them. Revoking an agent does not.

A configuration over 500,000 bytes or an unreadable recovery file stops an edit. A failed write can still leave a backup. These copies exclude registry entries and changes made outside HA Blood. Keep an independent Home Assistant backup.

## Undo an automation, script or scene change

HA Blood saves the existing configuration before each approved save, delete or restore. Ask an unrestricted Administrator agent to list saved versions for the configuration ID, for example “Show the saved versions of my morning automation, then wait for me to choose one.”

Restoring replaces the whole record and can reactivate actions. Check the operation, ID and backup in the approval. Each restore needs a new decision. To restore a deleted record, the assistant must say it expects the record to be missing. A changed record needs a fresh read.

The five latest distinct copies are shared across these three types, separately from dashboard copies, with the same size limit, storage and privacy caveats. Only edits made through the SDK are covered.

## Undo an Energy dashboard change

Ask an unrestricted Administrator agent to list `ha.energy.backups{}`, choose a time and restore it with the current revision. Restoring replaces **all four Energy preference lists**, including water and gas. Recorded statistics stay as they are.

Five distinct versions are kept in a separate, unencrypted file in private app storage. Each approved save or restore captures the previous settings, even if the write then fails. A first setup has no previous version. A missing current configuration, an unsupported list format or unreadable history prevents a restore.

## Private device data

HA Blood removes common credential fields from entity details, history and service results before the assistant’s Lua program sees them. Camera access tokens are omitted and recognized signed image URLs become `[redacted]`. Service results omit changes to entities the agent cannot read. It also filters recognized credentials, including JWTs, from state snapshots, automation traces, registry data and some diagnostics, and hides Core log lines with common credential markers. Check the original log in Home Assistant when troubleshooting.

The filter matches known field names and patterns. Custom states, free text and other APIs can still hold secrets. Exclude sensitive entities.

## Update HA Blood

1. Back up HA Blood.
2. Open **Settings → Apps → HA Blood** and choose **Update**. Keep the app installed to preserve your agents and settings.
3. Reconnect with your existing token and ask your assistant to read a sensor. Check exclusions and approvals in **Manage**.

Restoring an older backup can bring back tokens you revoked or replaced since. Keep the port disabled and revoke stale agents as soon as the app starts.

## Troubleshooting

Find what you're seeing below. If none of it fits, [ask for help](#get-help).

### The panel still says Finish connection setup

Assistants can't connect until port 9587 has a host port. Follow the step shown in the panel, save and restart HA Blood, then reopen the panel. If it says it couldn't read your connection settings, check the number beside **9587/tcp** under **Configuration → Network**.

### Open Web UI shows a blank screen

On iPhone, if only the Home Assistant header appears, open and close the sidebar once. If it stays blank, check the app is running in **Settings → Apps → HA Blood** and choose **Open Web UI** again. You can also open the same Home Assistant address in Safari. Sign in as an administrator. The web UI works even when the MCP port is disabled, so leave the port and tokens unchanged.

### The agent list does not load

Loading stops after 10 seconds. Choose the refresh button beside **Agents**. If the panel says **Unable to reach HA Blood**, reopen it and check the app is running. If it says **Home Assistant access ended**, reopen HA Blood as an administrator.

If it keeps happening, note the message and the time, then [ask for help](#get-help).

### The connection test fails

Check the device’s IPv4 address and the port under **Configuration → Network**. For Tailscale, also check the tailnet access rules allow that port. Home Assistant opening over Tailscale does not show that HA Blood’s port is reachable. Keep your working connection until the new one passes a read-only test.

### The assistant is refused

A `401` means HA Blood didn't accept the token. Check the header reads `Bearer`, one space, then the token. If you lost the token or aren't sure which one is in use, choose **Manage → Token and access → Replace token** and update the assistant.

A `403` can mean the client sends a browser `Origin` header, which HA Blood rejects. Connect from an assistant that runs outside a web page. If you use a gateway, its own access rules can also return `403`.

### An approval request doesn't appear

With **Home Assistant only**, open HA Blood as an administrator and leave it open. Requests appear above your agents and there are no phone push alerts. With **Assistant only**, an assistant that can't show forms is blocked, so choose another option under **Manage → Approvals**.

If the assistant says **Approval unavailable or already pending**, nothing was changed. Answer or deny the waiting request before trying again. If it expired, ask the assistant again. You can allow more time under **Manage → Approvals → Time to respond**.

If the panel says **Decision unconfirmed**, check whether the request is still there and check the device before retrying.

### The assistant reports a missing session

Sessions expire after 15 idle minutes. Reconnect with the same configuration. A new token is needed only if the old one was lost, replaced or revoked.

HA Blood keeps up to 32 sessions. When full, it first reuses slots of revoked or replaced tokens, then the reconnecting agent’s oldest session, then another agent’s spare one. Sessions waiting for approval are protected. If none is free, close an unused connection.

### A read fails

An entity can have a state without a registry entry. Use `ha.entities.details{entity_id="sun.sun"}` for its state and attributes. For energy preferences, check the Energy dashboard is configured. For calendars, check the integration is loaded. If Home Assistant denies a read, search `access`.

HA Blood returns short errors for known failures. Raw integration errors can contain private data and are not returned. After a failed write, check the current state before retrying.

## Get help

Contact whoever gave you HA Blood. It helps to send:

- The HA Blood version from **Settings → Apps → HA Blood**, and how you installed it.
- Your assistant's name and whether you connect from home, over Tailscale or through a gateway.
- What you tried, what you expected, the exact message and when it happened.
- Relevant lines from the app's **Log** tab, after removing private details.

Never send tokens, your assistant's MCP configuration, exported agent settings or Home Assistant session links. Screenshots can show these too, along with device names, so check them first.
