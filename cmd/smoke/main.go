package main

import (
	"careerapp/internal/plugin"
	"fmt"
	"path/filepath"
	"runtime"
)

func main() {
	ext := ".so"
	if runtime.GOOS == "windows" {
		ext = ".dll"
	}
	for _, name := range []string{"references", "tables", "documents", "analytics", "utilities"} {
		m, err := plugin.Load(filepath.Join("build", "plugins", name+ext))
		if err != nil {
			panic(err)
		}
		v := map[string]any{"action": "list", "name": "participants"}
		if name == "tables" || name == "references" {
			v = map[string]any{"action": "validate", "data": map[string]any{"name": "Тест"}}
		}
		res, err := m.Invoke(v)
		if err != nil {
			panic(err)
		}
		fmt.Printf("PASS %-12s keys=%d\n", name, len(res))
	}
}
