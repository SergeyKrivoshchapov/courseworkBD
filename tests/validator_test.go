package tests

import (
	"careerapp/internal/plugin"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func mod(t *testing.T, name string) *plugin.Module {
	t.Helper()
	ext := ".so"
	if runtime.GOOS == "windows" {
		ext = ".dll"
	}
	path, err := filepath.Abs(filepath.Join("..", "build", "plugins", name+ext))
	if err != nil {
		t.Fatal(err)
	}
	p, err := plugin.Load(path)
	if err != nil {
		t.Fatal(err)
	}
	return p
}
func TestTablesValidation(t *testing.T) {
	m := mod(t, "tables")
	_, err := m.Invoke(map[string]any{"action": "validate", "entity": "participant", "data": map[string]any{"school_grade": "12"}})
	if err == nil || !strings.Contains(err.Error(), "класс") {
		t.Fatalf("invalid grade was not rejected: %v", err)
	}
}
func TestReferencesValidation(t *testing.T) {
	m := mod(t, "references")
	_, err := m.Invoke(map[string]any{"action": "validate", "data": map[string]any{"name": " "}})
	if err == nil {
		t.Fatal("empty ref accepted")
	}
}
func TestDocumentRegistry(t *testing.T) {
	m := mod(t, "documents")
	r, err := m.Invoke(map[string]any{"action": "report", "name": "participants"})
	if err != nil || r["sql"] == nil {
		t.Fatalf("missing query: %#v %v", r, err)
	}
}
func TestAnalyticsCatalog(t *testing.T) {
	m := mod(t, "analytics")
	r, err := m.Invoke(map[string]any{"action": "list"})
	if err != nil {
		t.Fatal(err)
	}
	v, ok := r["charts"].(map[string]any)
	if !ok || len(v) < 5 {
		t.Fatalf("charts: %#v", r)
	}
}
