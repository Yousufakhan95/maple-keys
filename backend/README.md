# Patry backend

Run from `backend/` with Go 1.27. The check command also needs golangci-lint v2.16.0 on PATH.

```sh
go mod download
demo=$(mktemp -d)
cp -R ../sample "$demo/data"
DATA_DIR="$demo/data" go run ./cmd/api
```

In another terminal, run `curl -i http://127.0.0.1:8080/api/status`. Override the loopback address with `API_ADDR` if needed. The process reads environment variables directly. See [.env.example](.env.example).

## Local files

The [API and storage index](docs/INDEX.md) lists the routes and includes a [unit 210 walkthrough](docs/INDEX.md#unit-210-walkthrough). The command above runs on a disposable copy of the fictional Unit 210 records. Keep the original sample unchanged.

Use one server process per data directory. Set `DATA_DIR` to an existing directory by absolute path or relative to the server's working directory. Without it, inspection requests return `503`. The server never creates the data root.

| `GET /api/status` | Response |
| --- | --- |
| No directory configured | 200 with `{"dataReady":false}` |
| Directory opens successfully | 200 with `{"dataReady":true}` |
| Configured directory cannot be opened or closed | 503 with `storage unavailable` |

This probe opens and closes the directory. It never lists, creates or modifies files. Readiness does not guarantee write permissions.

## Development

Run `./check` for formatting, lint, existing tests and build checks. Go fetches the pinned [NilAway](https://github.com/uber-go/nilaway) and analyzer dependencies from the separate tools module on first use.
