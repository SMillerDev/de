package src

import (
	"net/http"

	"seanmolenaar.eu/de/src/api"
	"seanmolenaar.eu/de/src/ui"
)

func AssetHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { ui.AssetHandler(w, r) })
}

func AdminHtmlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { ui.AdminHtmlHandler(w, r) })
}

func HtmlHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { ui.HtmlHandler(w, r) })
}

func ApiHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { api.ApiHandler(w, r) })
}

func HealthHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { api.HealthHandler(w, r) })
}
