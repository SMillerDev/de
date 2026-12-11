package ui

import (
	"embed"
	"html/template"
	"log"
	"net/http"
	"slices"
)

var Version string

var HtmlFS embed.FS

func HtmlHandler(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path[1:]
	log.Default().Printf("HTML Request path: %s", path)

	page := "html/index.html"
	var data MainPageData = MainPageData{
		Language:  getSelectedLanguage(r),
		Languages: getLanguages(),
		Messages:  getMessages(),
		MapUrls:   getMapUrls(),
		Version:   Version,
	}

	w.Header().Add("Content-Type", "text/html; charset=utf-8")
	t, err := template.ParseFS(HtmlFS, page)
	if err != nil {
		log.Default().Printf("Error when parsing page: %f", err)
		w.WriteHeader(http.StatusInternalServerError)
		w.Write([]byte("Error!"))
		return
	}
	if t == nil {
		log.Default().Printf("Did not find page: %s", page)
		http.NotFound(w, r)
		return
	}

	err = t.Execute(w, data)
	if err != nil {
		log.Fatal(err)
	}
}

type MapUrls struct {
	Easy string `json:"easy,case:ignore"`
	Hard string `json:"hard,case:ignore"`
}

type MainPageData struct {
	Language  string
	Languages []string
	Messages  Messages
	MapUrls   MapUrls
	Version   string
}

func getSelectedLanguage(r *http.Request) string {
	requestLang := r.FormValue("language")
	languages := getLanguages()
	if requestLang == "" {
		return languages[0]
	}
	index := slices.Index(languages, requestLang)
	if index == -1 {
		return languages[0]
	}
	return languages[index]
}

func getMapUrls() MapUrls {
	return MapUrls{
		Easy: getEnvOrDefault("MAP_URL_EASY", "https://tile.openstreetmap.org/{z}/{x}/{y}.png"),
		Hard: getEnvOrDefault("MAP_URL_HARD", "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"),
	}
}
