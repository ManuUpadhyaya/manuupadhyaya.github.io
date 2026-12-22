#!/bin/bash
set -euo pipefail

manage_gemfile_lock() {
    # Never reset tracked edits, including when a bind mount has a different owner.
    local untracked
    if [[ -f Gemfile.lock ]] && untracked=$(git -c safe.directory="$PWD" ls-files --others -- Gemfile.lock 2>/dev/null) && [[ "$untracked" == Gemfile.lock ]]; then
        rm Gemfile.lock
    fi
}

install_node_dependencies() {
    local digest
    digest=$(sha256sum package-lock.json)
    if [[ -f node_modules/.math-build-lock && "$(<node_modules/.math-build-lock)" == "$digest" ]]; then
        return
    fi

    npm ci --ignore-scripts --prefer-offline --no-audit --no-fund
    printf '%s\n' "$digest" > node_modules/.math-build-lock
}

stop_children() {
    local pid
    for pid in "${jekyll_pid:-}" "${watch_pid:-}"; do
        [[ -n "$pid" ]] || continue
        kill "$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
    done
    jekyll_pid=
    watch_pid=
}

serve_args=(--watch --port=8080 --host=0.0.0.0 --livereload --trace --force_polling)
if [[ "${JEKYLL_ENV:-}" == development ]]; then
    serve_args+=(--unpublished)
fi

trap stop_children EXIT
trap 'exit 0' INT TERM
while true; do
    manage_gemfile_lock
    install_node_dependencies
    bundle check >/dev/null || bundle install
    bundle exec jekyll serve "${serve_args[@]}" &
    jekyll_pid=$!

    # Watch the directory so atomic file replacements trigger a restart too.
    inotifywait -qq -e close_write,moved_to,create --include '(^|/)_config\.yml$' . &
    watch_pid=$!
    wait -n -p finished "$jekyll_pid" "$watch_pid"
    [[ "$finished" == "$watch_pid" ]] || exit 0
    stop_children
done
