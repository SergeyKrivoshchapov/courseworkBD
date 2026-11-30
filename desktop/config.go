package main

import (
	"bufio"
	"errors"
	"os"
	"path/filepath"
	"strings"
)

type connectionConfig struct {
	host, port, database, ssl, signupPassword string
}

func readConnectionConfig() (connectionConfig, error) {
	exe, err := os.Executable()
	if err != nil {
		return connectionConfig{}, err
	}
	path := filepath.Join(filepath.Dir(exe), "career.conf")
	f, err := os.Open(path)
	values := map[string]string{}
	if err == nil {
		defer f.Close()
		lines := bufio.NewScanner(f)
		for lines.Scan() {
			line := strings.TrimSpace(strings.TrimPrefix(lines.Text(), "\ufeff"))
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			key, value, found := strings.Cut(line, "=")
			if !found {
				return connectionConfig{}, errors.New("ожидается настройка ИМЯ=значение в career.conf")
			}
			values[strings.TrimSpace(key)] = strings.TrimSpace(value)
		}
		if err := lines.Err(); err != nil {
			return connectionConfig{}, err
		}
	} else if !errors.Is(err, os.ErrNotExist) {
		return connectionConfig{}, err
	}
	get := func(key, fallback string) string {
		if v, ok := os.LookupEnv(key); ok {
			return v
		}
		if v, ok := values[key]; ok {
			return v
		}
		return fallback
	}
	return connectionConfig{
		host:           get("CAREER_DB_HOST", "127.0.0.1"),
		port:           get("CAREER_DB_PORT", "5433"),
		database:       get("CAREER_DB_NAME", "career_event_db"),
		ssl:            get("CAREER_DB_SSL", "prefer"),
		signupPassword: get("CAREER_SIGNUP_PASSWORD", ""),
	}, nil
}
