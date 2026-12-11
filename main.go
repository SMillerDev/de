package main

import (
	"embed"
	"fmt"
	"log"
	"net/http"
	"os"

	"github.com/NYTimes/gziphandler"
	"seanmolenaar.eu/de/src"
)

//go:embed css js img
var assetFS embed.FS

//go:embed html/*
var htmlFS embed.FS

var Version string

func main() {
	log.Default().Printf("Starting de %s", Version)
	src.InitDB()
	src.SeedDB()
	defer src.DbClose()

	src.SetAssetFS(assetFS)
	src.SetHtmlFS(htmlFS)
	src.SetVersion(Version)
	http.Handle("/api/{version}/{api}", gziphandler.GzipHandler(src.ApiHandler()))

	http.Handle("GET /css/", gziphandler.GzipHandler(src.AssetHandler()))
	http.Handle("GET /js/", gziphandler.GzipHandler(src.AssetHandler()))
	http.Handle("GET /img/", gziphandler.GzipHandler(src.AssetHandler()))
	http.Handle("GET /favicon.ico", gziphandler.GzipHandler(src.AssetHandler()))

	http.Handle("/admin", gziphandler.GzipHandler(src.AdminHtmlHandler()))
	http.Handle("/admin/{page}", gziphandler.GzipHandler(src.AdminHtmlHandler()))

	http.Handle("GET /health", gziphandler.GzipHandler(src.HealthHandler()))

	http.Handle("GET /{$}", gziphandler.GzipHandler(src.HtmlHandler()))

	port, found := os.LookupEnv("PORT")
	if found == false {
		port = "8085"
	}
	log.Fatal(http.ListenAndServe(fmt.Sprintf(":%s", port), nil))

}
