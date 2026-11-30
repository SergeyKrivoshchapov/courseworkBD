package tests

import (
	"bytes"
	"careerapp/internal/service"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestSpreadsheetRoundTrip(t *testing.T) {
	s := service.New()
	columns := []string{"Название", "Код", "Формула"}
	rows := []map[string]any{{"Название": "Новосибирск", "Код": "001", "Формула": "=1+2"}}
	data, err := s.ExportSpreadsheet("xlsx", columns, rows)
	if err != nil {
		t.Fatal(err)
	}
	book, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	defer book.Close()
	decoded, err := book.GetRows("Sheet1")
	if err != nil || len(decoded) != 2 || len(decoded[1]) != 3 ||
		decoded[0][0] != "Название" || decoded[1][0] != "Новосибирск" ||
		decoded[1][1] != "001" || decoded[1][2] != "=1+2" {
		t.Fatalf("unexpected contents: %#v, %v", decoded, err)
	}
	formula, err := book.GetCellFormula("Sheet1", "C2")
	if err != nil || formula != "" {
		t.Fatalf("text became an Excel formula: %q, %v", formula, err)
	}
	if _, err := s.ExportSpreadsheet("other", columns, rows); err == nil {
		t.Fatal("unknown export format accepted")
	}
}
