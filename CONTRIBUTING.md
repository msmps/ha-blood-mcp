# Contributing to HA Blood

You can build and test the server without connecting to a home. Use Docker with Buildx and a POSIX shell. Run these commands at the repository root.

## Check a change

```sh
docker buildx build --target tests -f Dockerfile.build .
./build.sh
```

The first command downloads the pinned Blood compiler and dependencies, builds the native target, then checks, lints and runs the Blood tests without network access. The second builds ARM64 and x86-64 executables and compares them with the ones in the app directory. A mismatch stops the check. Compare using the same build platform and tools when investigating differences.

For panel changes, run `./tests/panel.sh` with Node.js 24 or later, npm and Chrome installed. It uses simulated responses and checks the form on desktop and mobile.

## Find the code

- [Server](src/server.blood) starts the MCP and Home Assistant Ingress listeners. [Agents](src/agents.blood) stores grants and credential digests.
- [Registry](src/registry.blood) defines the functions the assistant can discover. [Dispatch](src/dispatch.blood) checks permissions and sends requests. [Approval](src/approval.blood) determines when to ask for confirmation.
- [Panel](mcp_ha_blood/panel.html) contains the HTML, CSS and JavaScript that Home Assistant serves. Update the [app guide](mcp_ha_blood/DOCS.md) when changing a user-facing control.

Keep examples synthetic. Leave out home addresses, tokens, device lists, logs and personal paths. For permission changes, test an allowed request and a refused one.

## Package a release

Keep the version in `package.blood`, `src/version.blood` and `mcp_ha_blood/config.yaml` in sync. Run `./build.sh --update` to replace the two executables, then `./build.sh` to check them. Include the application files and updated notices in the release commit.

Home Assistant reads [repository.yaml](repository.yaml) and installs [mcp_ha_blood](mcp_ha_blood/). Its Dockerfile picks the matching binary. Users do not need the compiler.
