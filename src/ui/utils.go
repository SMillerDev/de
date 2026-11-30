package ui

import (
	"os"
	"strings"
)

func getEnvOrDefault(key string, defaultValue string) string {
	value, found := os.LookupEnv(key)
	if found == false {
		value = defaultValue
	}
	return value
}

func getEnv(key string) string {
	return os.Getenv(key)
}

func getAdminPassword() string {
	return getEnv("ADMIN_PASSWORD")
}
func getAdminUser() string {
	return getEnv("ADMIN_USER")
}

func getLanguages() []string {
	return strings.Split(getEnvOrDefault("LANGUAGES", "en"), ",")
}
