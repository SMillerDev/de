#!/usr/bin/env sh

if [ "$1" != "go" ]; then
    npm install

    install node_modules/@picocss/pico/css/pico.min.css css
    install node_modules/leaflet/dist/leaflet.css css/leaflet.min.css
    install node_modules/leaflet/dist/leaflet.js js/leaflet.min.js
    install node_modules/leaflet.heat/dist/leaflet-heat.js js/leaflet-heat.min.js
    install node_modules/leaflet/dist/leaflet.js.map js
    install node_modules/leaflet.heat/dist/leaflet-heat.js.map js
fi

if [ "$1" != "js" ]; then
    export CGO_ENABLED=1
    go mod download
    go mod verify
    go tool minify --type js --output js/main.min.mjs js/main.mjs
    go tool minify --type js --output js/admin.min.mjs js/admin.mjs
    go tool minify --type css --output css/style.min.css css/style.css
    tags=""
    uname=$(uname -s)
    if [ "$uname" = "Linux" ]; then
        tags="linux"
    elif [ "$uname" = "Darwin" ]; then
        tags="libsqlite3 darwin"
    fi
    if [ -z "$VERSION" ]; then
        echo "No version set, using 0.0.0-dev"
        VERSION="0.0.0-dev"
    fi
    go build -o build/de -tags "$tags" -ldflags "-X main.Version=$VERSION"
fi
