package tests

import (
	"careerapp/internal/service"
	"strings"
	"testing"
)

func TestCSV(t *testing.T) {
	s := service.New()
	b, e := s.ExportCSV([]string{"name", "amount"}, []map[string]any{{"name": "=CMD('a')", "amount": "10"}})
	if e != nil {
		t.Fatal(e)
	}
	if !strings.Contains(string(b), "'=CMD") {
		t.Fatalf("formula injection not escaped: %q", b)
	}
}
func TestEntities(t *testing.T) {
	if len(service.Entities()) != 19 {
		t.Fatalf("expected 19 entities, got %d", len(service.Entities()))
	}
}
