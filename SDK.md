# Using the standalone SDK

HA Blood exposes two MCP tools. Use `search` to find a permitted Lua function, then pass a Lua program to `execute`. Start with a targeted search to get the arguments in one request.

| What you need                                                   | Pass to `search`                                     |
| --------------------------------------------------------------- | ---------------------------------------------------- |
| Find a function by task                                         | `{"query":"turn on light"}` or `{"query":"cpu ram"}` |
| Check a function’s arguments                                    | `{"query":"ha.entities.list"}`                       |
| Browse permitted names                                          | `{"query":""}`                                       |
| Get all permitted names and hints in one call                   | `{"query":"*"}`                                      |
| Get a first read and suggested next steps                       | `{"query":"guide"}`                                  |
| Plan a guarded edit as an unrestricted standalone Administrator | `{"query":"edit automation"}`                        |
| Inspect your agent’s grants                                     | `{"query":"access"}`                                 |

An empty query gives unrestricted Administrators a compact index. Smaller presets keep their inline hints. The braces in the index mark callable functions. Check the hints for required fields before executing.

Search matches space-separated keywords in any order within a single result for queries up to 128 bytes. Longer queries use literal matching. Try `lights`, `sensors`, `automations` or `add-ons`. Searching for `light.turn_on` suggests `ha.power.set` if you have control access. Only when the user requests the action, pass code such as `return ha.power.set{entity_id="light.desk", power="on"}` to `execute`. Search reflects policy. An optional integration may be missing on the host.

If keyword matching finds nothing, a question such as `read the state of sun.sun` suggests `ha.entities.get`. Pass `return ha.entities.get{entity_id="sun.sun"}` to `execute`. The suggestion does not confirm that the entity exists or that you can read it. For `run custom sandboxed code`, search points to `execute` with a short Lua example.

The Lua functions are wrappers around one Blood dispatcher. [The registry](src/registry.blood) holds the public names, transports, paths and help. Blood builds wrappers from its own constants, checks each call against policy again, and supplies credentials only when talking to Home Assistant. There is no runtime schema import, external MCP connection or Python sidecar.

## Ask for an editing guide

HA Blood adds optional guides to `search`. Ask for `guide` to see an example read and next steps for this agent. For an existing configuration, search `edit automation`, `edit script`, `edit scene`, `edit dashboard` or `edit energy`. The equivalent `guide` plus a topic works too. Editing guides require an unrestricted standalone Administrator. Ordinary search, `*` and the SDK index stay separate from the guides.

The first line of each guide is a Lua read. Replace the example ID or select the named dashboard before passing that line to `execute`. For example, `edit script` starts with `return ha.script.get{id='demo',versioned=true}`. Review the returned configuration, then use that revision as `if_revision` in a separate write. Read again if it changed. For a new record use the [first-save guard](#save-only-if-absent).

Search only returns advice. It never executes the example, fetches your configuration or grants approval. Unconditional saves remain possible where the SDK permits them.

## When a call needs entity state

HA Blood skips the full state download for a single direct remote read such as `return ha.events.list()`, `return ha.system.stats()` or `return ha.entities.details{entity_id="sun.sun"}`. This applies to empty arguments and simple quoted `id` or `entity_id` values. HA Blood also recognizes a single local variable holding the quoted ID. The usual Lua sandbox, grants and request budget apply.

Select just the fields you need. A simple dotted path after an independent read still skips the full snapshot. Both Lua table call styles work.

```lua
return ha.entities.details({entity_id="sun.sun"}).state
```

For a single state, `return states["sun.sun"]` can reuse the one-second snapshot. Use `ha.entities.details` for a fresh entity request or a nested attribute such as `.attributes.friendly_name`. Indexing and joins still use the regular snapshot path. Local entity helpers, scripts that can reference state, and writes retain the one-second snapshot behavior. Avoid returning a large record just to save a state lookup.

## Device attributes and service results

HA Blood filters the JSON returned by `ha.entities.details`, `ha.history.get` and `ha.services.call` before it enters Lua. Access tokens, passwords, API keys and other [recognized credential fields](src/codec.blood) are omitted recursively. A recognized credential-bearing URL becomes `[redacted]`. The same rules apply to every agent, including unrestricted administrators. Use `ha.camera.snapshot` with an allowed `camera.*` or `image.*` entity for JPEG or PNG up to 1.5 MB.

### Entity filters and history

- `ha.entities.list{area="Kitchen",domain="light"}` matches an area ID or name. An explicit entity area overrides its device area. This filter needs `areas.list`, `devices.list` and `registry.list` and reads those registries only when requested.
- `ha.history.get{entity_id="sun.sun",start="2026-12-01T00:00:00Z",["end"]="2026-12-03T00:00:00Z"}` selects up to seven days. Use whole seconds and Z or a signed HH:MM offset. Without an end, the period is 24 hours. Without either time, it is the last 24 hours.
- For several entities use `return ha.history.get{entity_ids={'light.desk','switch.fan'}}`. Supply either one ID or a list of 1–16 distinct IDs. A single forbidden ID rejects the whole request. Match results by entity ID because an entity may have no records.
- Use `return ha.entities.list{label='Night Mode',domain='light'}` for a label name or ID assigned directly to the entity. This needs an unrestricted Administrator and uses two extra registry requests. Device and area labels are excluded.
- `ha.logs.get{query="mqtt",level="ERROR",limit=20}` searches redacted Core log entries including tracebacks. Optional filters include a case-insensitive substring (1–128 bytes), severity (DEBUG, INFO, WARNING, ERROR or CRITICAL) and the latest 1–1000 entries (default 200 when filtering). With no arguments it returns the full redacted log.
- Administrators without exclusions can manage stored `input_boolean`, `input_number`, `input_select`, `input_text`, `input_datetime`, `counter` and `timer` helpers. Search for a domain before using its `list`, `create`, `update` or `delete` function. Writes require approval. Supply the complete settings on update because omitted fields can reset. YAML helpers are outside these collections.

**Password fields.** Home Assistant's password display mode masks the text in its UI. Agents with entity access may still read its value through states and history. Exclude sensitive entities from their access. HA Blood hides password initial values from helper settings and rejects setting them. Updating a password helper can clear its initial value.

- `ha.entities.list{query="kitchen"}` searches IDs and friendly names. Name matching ignores ASCII case. Results still contain only the visible ID and state.
- For a service that supports responses, an unrestricted Administrator can request `return_response=true` alongside `service` and `data`. This requires approval. The result contains `changed_states` and `service_response`, with credential filtering applied to both. Omit the flag for the usual array of visible changes. A response can contain household data unrelated to the target, so restricted agents cannot request one.
- For `hacs.download` and `hacs.remove`, pass the repository ID from `hacs.list` as `repository`. The owner/name string is for `hacs.add`.
- `ha.hacs.*` uses Marketplace on current Core. Older HACS commands are tried once only when Core explicitly reports an unknown command. Marketplace may require a GitHub connection and warning acceptance by the calling account. HA Blood cannot accept that warning for you. When the app account cannot complete setup, manage the repository in Home Assistant.

```lua
local result = ha.services.call{
  service="weather.get_forecasts",
  data={entity_id="weather.home",type="daily"},
  return_response=true
}
return result.service_response["weather.home"].forecast[1]
```

A service call can return changes to multiple entities. Only rows with valid entity IDs within the agent’s read scope reach Lua. Remaining rows keep their order. This limits the data in the response. An action can still have indirect effects through groups or automations.

HA Blood checks state values when populating the snapshot. A recognized signed URL, Home Assistant webhook URL or value beginning with `Bearer ` appears as `[redacted]` in `states`, `ha.entities.get` and `ha.entities.list`. Changing the search query or accessing the table directly uses the same filtered snapshot.

The recursive filter also covers `system.config`, `system.health`, `integrations.list`, `devices.list`, `registry.get`, `registry.list`, `traces.get`, `traces.list`, `issues.list`, `backups.list` and `backups.details`. For `logs.get`, the server replaces entire lines that contain recognized markers, including authorization headers and password fields. This can hide harmless diagnostic text too.

HA Blood also recognizes embedded Bearer values, authorization and cookie headers, common credential assignments and PEM private key markers in filtered strings. In `logs.get`, the filter hides each line from the private key header through the matching footer. A missing footer hides the rest of the response. If a log starts partway through a key, the filter cannot identify the preceding key material.

HA Blood checks for credential assignments embedded in otherwise ordinary strings. Quoted JSON keys, Python-style dictionary entries and whitespace around `:` or `=` are recognized for the same field names as structured results. For example, `{"token":"example"}` and `passphrase = example` are hidden before Lua sees the value. A diagnostic such as `token_count: 2` remains readable. For log output, only the affected line is replaced.

HA Blood also hides strings containing a common compact JWT pattern before Lua sees filtered data. The check looks for a case-sensitive `eyJ` header prefix and three nonempty base64url segments in strings of at least 20 bytes. It checks the shape only. It can hide ordinary text with that shape and miss other header encodings, opaque tokens and split credentials. In logs it hides the matching line.

HA Blood also hides Home Assistant Ingress paths containing `/api/hassio_ingress/` and strings containing 64 consecutive hexadecimal characters, the format of a bare HA Blood agent token. This also hides SHA-256 checksums in filtered results. The filter replaces the entire affected value or log line before Lua can read it.

HA Blood recognizes `accessKey`, `secretKey`, `apiToken`, `authToken`, `sessionToken`, `xApiKey`, `setCookie` and `proxyAuthorization` regardless of capitalization. It omits these fields in filtered JSON and hides matching assignments in filtered text and logs. A field such as `accessKeyCount` stays visible.

The filter covers known names and patterns. Free text, unlabeled state values, raw template output, multiline secrets, logs, traces, configuration records and recovery copies may still contain sensitive information. Editable configuration stays intact so saving a record cannot silently discard credential fields because of this filter. Avoid storing credentials as states. Use exclusions and limit Administrator access.

## Save only if absent

For a first save, pass `if_revision="missing"` on `automation.save`, `script.save`, `scene.save`, `dashboards.save` or `energy.save`. For example, this requests a script that waits one second when run.

```lua
return ha.script.save{
  id="example_delay",
  data={alias="Example delay",sequence={{delay=1}}},
  if_revision="missing"
}
```

The approval covers the condition and the exact payload. After approval, the server uses the same read as automatic recovery. A first save needs one read and one write. If the target already exists, the save stops after the read. Read the existing configuration with `versioned=true` and choose another ID or review a replacement. Never drop the condition just to retry.

For dashboards the check applies to stored contents at the selected `url_path`, not to the dashboard registration. For Energy it applies to the entire preferences record. Only an explicit missing-record response from Core qualifies. A failure to read the target is insufficient. Home Assistant can still accept a competing write between the final check and the save.

## Avoid overwriting a concurrent edit

HA Blood supports optional revision checks on automation, script and scene configurations. First read the configuration and its revision in one request.

```lua
return ha.automation.get{id="morning",versioned=true}
```

The result contains `config` and an opaque `revision`. The ID is the configuration key. Keep the revision you reviewed and pass it as `if_revision` alongside `id` and the complete replacement `data` on `save`, or alongside `id` on `delete`. The same syntax works for `ha.script` and `ha.scene`. For example, to request deletion after reviewing a script, replace the placeholder with its actual revision.

```lua
return ha.script.delete{id="obsolete",if_revision="<revision from the reviewed script>"}
```

The revision is part of the approval. After approval, HA Blood reads the record again immediately before writing. This costs one additional request against the eight-request budget and requires read access. Missing records, unavailable reads and differing response bytes stop the write. Read the current record and reconcile the differences before requesting approval again. Formatting changes alone can cause a conflict.

An ordinary `get` still returns the original configuration. Omitting `if_revision` allows unconditional writes. The [Core configuration API](https://github.com/home-assistant/core/blob/2026.12.4/homeassistant/components/config/view.py) handles the read and write separately, so another edit can still land between them. Keep a backup.

### Recover an automation, script or scene

HA Blood captures the existing configuration after approval, immediately before a save, delete or restore through these SDK groups. A versioned edit reuses its revision check. An unconditional edit now also spends one request reading the old configuration. Creating a record has no previous version to save.

List saved copies by configuration ID. Substitute `script` or `scene` for `automation` as appropriate.

```lua
return ha.automation.backups{id="morning"}
```

Each entry contains a `backup` identifier and a `saved_ms` Unix timestamp in milliseconds. The listing omits the contents. Select a copy and read the current record with `versioned=true`. For a deleted record, use the literal `"missing"` instead of the current revision. HA Blood requires the specific missing-resource response from Core. A generic 404 stops the restore.

```lua
return ha.automation.restore{
  id="morning",
  backup="<selected backup ID>",
  if_revision="<current revision>"
}
```

Only unrestricted standalone Administrator agents can list or restore copies. Restores require a fresh decision in Home Assistant and are bound to the original type and ID. HA Blood sends the saved JSON directly to Core. No Lua conversion is involved. Replacing an existing record preserves its current contents for undo. Review actions carefully before reactivating an automation or script.

The three groups share five distinct copies, separate from dashboard history. Unreadable storage or a current record over 500,000 bytes stops the edit. An attempted write may leave a copy even if Core rejects it. Copies may contain sensitive settings and are unencrypted. See [retention and handling](mcp_ha_blood/DOCS.md#undo-an-automation-script-or-scene-change).

### Dashboard contents and energy preferences

HA Blood extends the same check to [dashboard contents](https://github.com/home-assistant/core/blob/2026.12.4/homeassistant/components/lovelace/websocket.py) and [energy preferences](https://github.com/home-assistant/core/blob/2026.12.4/homeassistant/components/energy/websocket_api.py). Read a dashboard by its URL path, or omit `url_path` to select the default.

```lua
return ha.dashboards.get{url_path="kitchen-main",versioned=true}
```

Use the same path and the reviewed revision with `ha.dashboards.save` or `ha.dashboards.clear`. Save takes the complete dashboard in `config`. Clear removes its stored contents. These checks do not cover dashboard registry changes such as renaming or deleting the dashboard itself. A revision for the default dashboard and one for a named dashboard are distinct even when the contents match.

```lua
return ha.energy.get{versioned=true}
```

Use `ha.energy.save` with `if_revision` and the preference lists you want to replace. Core accepts `energy_sources`, `device_consumption`, `device_consumption_water` and `device_consumption_gas`. For first setup, use [the missing-record guard](#save-only-if-absent). Avoid replacing lists from a partial projection or passing an empty Lua table as an empty array.

HA Blood saves the previous Energy preferences before an approved save or restore. An unrestricted Administrator can list the last five distinct versions. Use separate executions to list copies, read the current revision and request a restore after choosing a backup.

```lua
return ha.energy.backups{}
```

```lua
return ha.energy.restore{backup="<selected backup ID>",if_revision="<current revision>"}
```

Home Assistant must approve each restore. All four lists are replaced together, including empty arrays. A partial, unknown or malformed set of lists stops the edit. A first save has no prior settings to capture. Restoring requires an existing configuration. Each copy is limited to 500,000 bytes and stored unencrypted in the app’s private data. The list exposes only IDs and timestamps. Restore again with a fresh revision to undo a change.

The approval includes the requested changes and revision. The server checks the selected configuration after approval. Dashboard checks request a forced read. These two WebSocket checks compare the encoded configuration and its target. Changed key order can trigger a conflict. The same non-atomic write limitation applies.

### Read or replace one dashboard value

HA Blood lets an unrestricted Administrator read a selected value even if the whole dashboard exceeds the 16 KiB MCP result limit. Start with a view, card or field and request its revision.

```lua
return ha.dashboards.get{
  url_path="kitchen-main",
  path={"views",1,"cards",2},
  versioned=true
}
```

The `config` field contains just the second card of the first view. The revision covers the entire dashboard and its URL path. Use a separate call to propose a change. Substitute the reviewed revision below.

```lua
return ha.dashboards.patch{
  url_path="kitchen-main",
  path={"views",1,"cards",2,"title"},
  value="Kitchen lights",
  if_revision="<revision from the card read>"
}
```

Paths begin with `"views"` and a positive, one-based view index. Add string keys and one-based array indices up to 24 components. For a section, try `{"views",1,"sections",2,"cards",1}`. Omit `url_path` in both calls for the default dashboard.

By default a patch replaces one existing value. Every patch requires approval and a revision. The approval shows the path and replacement. After approval the server reads the dashboard once, checks the revision, applies the replacement in Blood and sends one complete configuration to Core. An edit elsewhere on the dashboard also invalidates the revision. The read and write remain separate. Siblings stay in JSON, preserving empty arrays, nulls and exact numbers. Lua conversion limits still apply to the value you read or supply. Prefer replacing a single field over copying a card through Lua.

### Insert or remove a dashboard card

HA Blood supports two additional operations on existing `cards` arrays. First read the view or section with `versioned=true`. Check its contents before choosing an index. Insert at position 2 to place the new card before the current second card, or append when the list has one card.

```lua
return ha.dashboards.patch{
  url_path="kitchen-main",
  path={"views",1,"cards",2},
  op="insert",
  value={type="tile",entity="light.kitchen"},
  if_revision="<reviewed revision>"
}
```

Read the dashboard again after any change. To remove a card, use its current one-based index and omit `value`.

```lua
return ha.dashboards.patch{
  url_path="kitchen-main",
  path={"views",1,"cards",2},
  op="remove",
  if_revision="<newly reviewed revision>"
}
```

For a section use a path like `{"views",1,"sections",2,"cards",1}`. Insert accepts a card object with a nonempty `type` and an index from 1 through the current length plus one. Removal requires an existing card and preserves an empty list when the last card is removed. These operations cannot insert or remove views, sections or arbitrary fields. The agent and reviewer should verify that referenced entities and card types are available in the dashboard.

### Restore dashboard contents

HA Blood saves an existing dashboard before an approved save, patch, clear or restore. It reuses the forced read for revision checks. An unconditional dashboard save or clear now spends one additional request to capture the old version. The store is private to the app and shared across unrestricted Administrator agents.

```lua
return ha.dashboards.backups{url_path="kitchen-main"}
```

The newest entry comes first. Each entry contains only a `backup` ID and a `saved_ms` Unix timestamp in milliseconds. Obtain the current revision with a versioned dashboard read. Restoring requires a separate Home Assistant administrator decision, including when the MCP client supports forms.

```lua
return ha.dashboards.restore{
  url_path="kitchen-main",
  backup="<selected backup ID>",
  if_revision="<current revision>"
}
```

For a cleared dashboard use `if_revision="missing"`. This requires Core to report that the configuration is absent. An existing dashboard, any other read failure or a backup from another path stops the restore. The default dashboard uses no `url_path` on either call. The operation cannot recreate a deleted registry entry. A successful restore replaces the full dashboard and retains a copy of the prior contents if present.

The file retains at most five distinct versions across all dashboards. Consecutive identical snapshots share an entry. An approved attempt may leave a snapshot even if the subsequent save fails. Edits fail closed if the existing dashboard exceeds 500,000 encoded bytes or storage fails. The copies can include sensitive settings and are unencrypted. See [storage and retention](mcp_ha_blood/DOCS.md#undo-a-dashboard-change). Keep independent backups. This feature does not cover registry edits or writes outside these SDK operations.

## Calendars

Search for `calendars` to see all permitted calls. Use `return ha.calendar.list()` to find the calendar’s entity ID. This example reads three days from a Local Calendar. Lua reserves `end`, so use the bracket syntax shown here.

```lua
return ha.calendar.events{
  entity_id="calendar.demo",
  start="2035-01-01T00:00:00Z",
  ["end"]="2035-01-04T00:00:00Z"
}
```

For an approved all-day creation, call `ha.calendar.create` with `entity_id`, `summary`, `start_date` and `end_date`. The end date is exclusive. For a timed event use `start_date_time` and `end_date_time` instead.

To edit a single non-recurring event, first read its UID from the calendar. Supply the complete replacement event, including any description and location you want to keep. Core’s update command uses `dtstart` and `dtend` inside `event`.

```lua
return ha.calendar.update{
  entity_id="calendar.demo", uid="<UID from calendar.events>",
  event={summary="Changed", dtstart="2035-01-02", dtend="2035-01-03"}
}
```

Only use `ha.calendar.delete{entity_id="calendar.demo",uid="<UID>"}` for a confirmed deletion. Read the date range again to verify the change. Support for writes, UIDs and recurring events varies by calendar integration.

## CPU and memory

On Home Assistant OS, an Administrator without exclusions can request live readings. The standalone app requests Supervisor Manager access to read these statistics. No sensor configuration is needed.

```lua
return ha.system.stats() -- core and supervisor
```

```lua
return ha.apps.stats{id="core_ssh"} -- one running app by slug
```

Omit the ID with `ha.apps.stats()` to get all running apps keyed by slug. Use the installed app’s actual slug for a single sample. Repository installations have a different prefix from local installations. The server samples running apps concurrently and rejects batches larger than 16. Use individual IDs on larger installations.

Each reading contains `cpu_percent`, `memory_usage` in bytes and `memory_percent`. These measure individual services, not the whole host. The system call fetches both readings concurrently. Each metrics call counts once against the eight-call budget. There is no background polling or metrics cache. Missing Supervisor, unavailable apps or failed reads produce an error instead of a zero reading.

## To-do lists

Search for `to-do` as an unrestricted Administrator. Start with a read and replace `todo.shopping` with the actual list ID. The result has an `items` field.

```lua
return ha.todo.list{entity_id="todo.shopping"}.items
```

Use a separate execution for each change. For example, add a task, read the list again, then use its returned `uid` to distinguish tasks with similar names.

```lua
return ha.todo.add{entity_id="todo.shopping", item="Milk"}
```

```lua
return ha.todo.update{entity_id="todo.shopping", item="REPLACE_WITH_UID", status="completed"}
```

Use `status="needs_action"` to reopen a task. Use `rename` to edit the title. For ordering, `todo.move` takes `uid` and optionally `previous_uid`. Check the result with another list read. Individual deletion uses `todo.remove` with `item` set to the UID.

HA Blood adds `todo.remove_completed`. **This deletes every completed task on one list at execution time**, including tasks completed while the approval was pending. Review the list in Home Assistant before approving. For an exact selection, remove individual items instead. Both deletion methods require Home Assistant approval. HA Blood does not keep a recovery copy of tasks.

```lua
return ha.todo.remove_completed{entity_id="todo.shopping"}
```

## Editing registry entries

Search for the exact operation, such as `zones.create`. Run each write separately so the reviewer can check the target and fields. Use the identifier returned by Core, even if the name changes.

| SDK group    | Creation fields                 | ID in returned record | Update and delete arguments |
| ------------ | ------------------------------- | --------------------- | --------------------------- |
| `areas`      | `name`                          | `area_id`             | `area_id`                   |
| `floors`     | `name`                          | `floor_id`            | `floor_id`                  |
| `labels`     | `name`                          | `label_id`            | `label_id`                  |
| `categories` | `scope`, `name`                 | `category_id`         | `category_id`, `scope`      |
| `zones`      | `name`, `latitude`, `longitude` | `id`                  | `zone_id`                   |
| `dashboards` | `title`, hyphenated `url_path`  | `id`                  | `dashboard_id`              |
| `resources`  | `url`, `res_type`               | `id`                  | `resource_id`               |

For updates, put changed fields alongside the identifier. For example, find the dashboard with `return ha.dashboards.list{}` and copy its `id` into the next call.

```lua
return ha.dashboards.update{dashboard_id="REPLACE_WITH_ID", title="Kitchen"}
```

Use `dashboards.update` for dashboard metadata and `dashboards.save` for dashboard content. Category reads require the same scope as writes, for example `return ha.categories.list{scope="automation"}`. Check the list after deletion because Core can return a plain success message.

## Assist pipelines

HA Blood supports a text-only pipeline with no speech or wake-word engine. Search for `pipelines.create` to see its four required fields. To request a new pipeline on a home with Assist configured, use a separate approved call.

```lua
return ha.pipelines.create{
  name="Desk", language="en",
  conversation_engine="conversation.home_assistant", conversation_language="en"
}
```

Core requires explicit nulls for unused voice fields. Creation fills them in before approval. To edit, read `ha.pipelines.list{}` and find the current entry in `pipelines`. Use its `id` as `pipeline_id` and pass the complete settings to `ha.pipelines.update`. Do not send the original `id` key.

For updates, supply all seven fields below. Use the existing string to preserve a value or `false` to send JSON null. Check the approval before accepting any changes. An omitted field stops the edit before approval.

- Speech recognition uses `stt_engine` and `stt_language`.
- Speech synthesis uses `tts_engine`, `tts_language` and `tts_voice`.
- Wake-word detection uses `wake_word_entity` and `wake_word_id`.

This conversion applies only to those seven fields. For example, `prefer_local_intents=false` remains a boolean. The backup and revision safeguards for dashboard edits do not apply to pipeline edits.

## Backup progress

HA Blood adds `ha.backups.status{}` for Administrators with no exclusions. Search for `backup status`. Run this in a fresh `execute` call after requesting a backup.

```lua
return ha.backups.status{}
```

- `manager` reports Core’s current work. Values are `idle`, `blocked`, `create_backup`, `receive_backup` and `restore_backup`.
- When Core has a latest action, `last_action` identifies the operation and `last_state` reports `in_progress`, `core_restart`, `failed` or `completed`. A recognized stage appears in `last_stage`. After a restart Core may have no previous event.
- An idle manager can follow a failed backup. The latest event has no job ID and could refer to another request. On Supervisor installations where `backups.create` returns a 32-character hexadecimal Supervisor job ID, use `ha.jobs.status{id=...}` with that value to check the specific job while available. Check `ha.backups.list{}` for the resulting archive before retrying.

One status call requests Core’s `backup/info` once. Core can still enumerate backup destinations. Only the selected status fields reach Lua. There is no polling, cached completion claim or change to backup creation approval.

## Supervisor job progress

HA Blood adds a read-only status check for Administrators with no entity exclusions. Search for `jobs.status`. Run each expression in a separate `execute` call.

```lua
return ha.jobs.status{} -- newest 16 visible root jobs, newest first
```

```lua
return ha.jobs.status{id="0123456789abcdef0123456789abcdef"} -- substitute the returned id
```

Each row contains `id`, `name`, `progress` (0–100), `state` and `error_count`. A job is `pending` until started and `running` until done. A finished job with reported errors is `failed`, otherwise `completed`. Only the selected job's own errors count. No child tree, job reference, raw error text or extra payload is returned.

Each call makes one Supervisor GET with a three-second timeout and a 1 MiB response limit. No background polling runs. Supervisor can remove finished jobs. An unavailable ID does not establish success or failure. Check the resulting state before retrying a change. This tracks Supervisor jobs only. It does not create jobs, correlate Core service calls with jobs, or retain a job history.

## Examples

With default grants, send `{"code":"return ha.entities.overview()"}` to execute. For longer programs use the same code field.

```lua
local ids = {}
for _, light in ipairs(ha.entities.list{domain="light",state="on"}) do
    ids[#ids+1] = light.id
end
return ids
```

With `entities.details` granted and `sun.sun` readable, project only the needed attribute.

```lua
local sun = ha.entities.details{entity_id="sun.sun"}
return {state=sun.state, elevation=sun.attributes.elevation}
```

With `areas.list` and `devices.list` granted, join both results locally.

```lua
local areas, counts = {}, {}
for _, a in ipairs(ha.areas.list()) do areas[a.area_id]=a.name end
for _, d in ipairs(ha.devices.list()) do
    local name = areas[d.area_id] or "Unassigned"
    counts[name]=(counts[name] or 0)+1
end
return counts
```

With the Device control preset, use `ha.power.set{entity_id="light.desk",power="off"}` or `ha.services.call{service="light.turn_on",data={entity_id="light.desk",brightness_pct=60}}`. Inspect `search` with query `access` for effective grants. The `service:routine` marker covers [single-device controls](mcp_ha_blood/DOCS.md#approvals), including switch on/off for smart plugs. Unrestricted Administrator grants include `service:*` with mandatory checks for sensitive and forbidden operations. Exclusions take precedence over wildcard access.

## Protected writes

Use a separate `execute` call for each protected write. The first pass resolves the operation and arguments in Blood. The standalone app holds the proposed action in memory and continues serving other calls while the decision is pending. When the reviewer approves, Blood checks the credential, grant revision and deadline. It runs the code once more and compares the resulting action against the approved operation, arguments, risk and temperature unit before dispatch. The older Core integration uses a one-use ticket for this check. Earlier reads can run twice, and the snapshot can change. Keep routine controls separate from protected actions. A completed control cannot be rolled back if a later operation fails.

The server records form support from MCP initialization for the 2025-06-18 and 2025-11-25 protocols. Clients must accept an SSE response on the original POST and send the JSON-RPC elicitation response on a new POST with the same bearer token and session ID. A positive decision requires both `action: accept` and boolean `content.approve: true`. Use a client timeout longer than the selected approval window (30, 60, 120 or 300 seconds). See [approval routing](mcp_ha_blood/DOCS.md#approvals). Treat a lost response after approval as ambiguous and check state before retrying.

## Read failures

A visible entity can have no entry in the entity registry. Use `ha.entities.details{entity_id="sun.sun"}` for the current state and attributes. Use `ha.registry.get` for registry metadata only. For integrations such as calendar, check availability without returning the full system configuration.

```lua
for _, name in ipairs(ha.system.components()) do
    if name == "calendar" then return true end
end
return false
```

HA Blood translates recognized Home Assistant read failures into short hints. Unknown errors receive a generic message. No raw upstream error bodies or WebSocket messages are copied into these hints.

## What the SDK covers

| Family                | Native implementation                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------- |
| States                | Filter, count, get, full details, history (24 h default, up to 7 days), statistics and related items                   |
| Organization          | Entity and device registries, floors, areas, labels, categories and zones                         |
| Configuration         | Automation, scene and script configurations by ID, traces, blueprints, dashboards and resources   |
| Interaction           | Services, events, Assist conversation, pipelines, Jinja, to-do, calendars and camera images       |
| Operations            | Energy preferences, integration flows, groups, themes, updates, repairs, logs, health and backups |
| Optional integrations | HACS, ZHA, Thread, Z-Wave JS and Supervisor apps                                                  |

Arguments follow the HA Core 2026.12.4 API. For a WebSocket call, pass the command fields as a table, excluding the envelope's id and type. For configuration edits use `{id="configuration_key",data={...}}`. Save replaces the configuration. Helpers implemented by integrations use their config flow handler and step IDs. There is no automatic flow completion. Camera snapshots attach one JPEG or PNG of up to 1.5 MB to a successful tool result.

**Deployment prerequisites.** HA Blood reads Supervisor statistics directly. The app does not expose raw app settings or app management to agents. Calendar, HACS and radio calls require their respective integrations.

## Limits and verification

The initial state snapshot remains stable throughout a program. Start another execution for fresh state after writes. Lua numbers are doubles. Use strings for identifiers. Dense one-based tables become arrays, empty tables become objects, and JSON null becomes Lua nil. Avoid round-tripping configuration containing nulls, empty arrays or large integers through Lua. Output tables are JSON text. Requests are serialized and long-running operations may outlive their timeout. Check the resulting state before attempting a retry.

HA Blood supports [agent settings transfer](mcp_ha_blood/DOCS.md#copy-agent-settings) through the administrator panel. Lua cannot import profiles, retrieve tokens or change agent permissions.

This release does not establish full behavioral parity. Missing workflows include automatic recovery for other configuration types, dashboard screenshots, guided best-practice enforcement, comprehensive free-text redaction, full app settings transfer, issue submission, full app and radio lifecycle handling, and end-to-end tracking of Core operations. The registry is an API inventory, not a guarantee of feature equivalence.
