package ui

import (
	"embed"
	"html/template"
	"log"
	"net/http"
	"slices"
)

var HtmlFS embed.FS

func HtmlHandler(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path[1:]
	log.Default().Printf("HTML Request path: %s", path)

	page := "html/index.html"
	var data MainPageData = MainPageData{
		Language:  getSelectedLanguage(r),
		Languages: getLanguages(),
		Messages:  getMessages(),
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

type MainPageData struct {
	Language  string
	Languages []string
	Messages  Messages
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
